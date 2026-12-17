import {
	IDataObject,
	IExecuteFunctions,
	INode,
	INodeExecutionData,
	NodeApiError,
	NodeOperationError,
} from 'n8n-workflow';
import {
	apiPath,
	apiRequest,
	getErrorFromBody,
	pollRunStatus,
	toNodeApiError,
} from './genericFunctions';
import { consts } from '../helpers';

/**
 * Use-case operations run one curated Actor with a fixed input shape, so n8n can offer them
 * on Gateway credits (billed through n8n's shared Apify account). Each operation describes its
 * Actor with a `UseCaseSpec`; `executeUseCase` runs it.
 */

/** A count parameter that multiplies the cost, such as places or reviews per place. */
export interface UseCaseLimit {
	/** Node parameter holding the count. */
	parameter: string;
	default: number;
	/** Lowest accepted value. Keep it at 1 where the Actor reads 0 or empty as "no limit". */
	min: number;
	/** Gateway mode clamps the count to this; regular mode sends the user's value. */
	hardMax: number;
}

export interface UseCaseSpec {
	/** `username~actor-name` */
	actorId: string;
	/** The main results count. */
	maxResults: UseCaseLimit;
	/** Other counts that raise the cost, clamped like `maxResults`. */
	extraLimits?: UseCaseLimit[];
	/** Other node parameters passed to `buildInput`, read for each item. */
	parameters: string[];
	/** Pay-per-event prices in USD at the Bronze tier. Documents what `estimateMaxChargeUsd` uses. */
	eventPricesUsd: Record<string, number>;
	/** Maps node parameters to Actor input. Throws an `ApplicationError` for invalid input. */
	buildInput(params: IDataObject): IDataObject;
	/** Most dataset items `input` can produce, used as the `limit` of the dataset read. */
	getMaxItems(input: IDataObject): number;
	/** Worst-case charge in USD for `input`, sent as `maxTotalChargeUsd` in gateway mode. */
	estimateMaxChargeUsd(input: IDataObject): number;
}

// Memory assumed for the run start fee, instead of fetching the Actor for its default memory:
// 32 GB is the most a run gets on Apify's standard plans, so the estimate stays above the real
// fee. At $0.00005 per GB it adds at most $0.0016 to the cap.
const ASSUMED_MAX_RUN_MEMORY_GB = 32;

/** Worst-case `apify-actor-start` charge, priced per GB of run memory. */
export function estimateActorStartUsd(pricePerGbUsd: number): number {
	return pricePerGbUsd * ASSUMED_MAX_RUN_MEMORY_GB;
}

/**
 * Whether n8n runs this node on Gateway credits: it marks the API key credential slot it
 * manages with `__aiGatewayManaged`. OAuth2 is never gateway-managed.
 */
export function isGatewayManaged(this: IExecuteFunctions): boolean {
	const authentication = this.getNodeParameter('authentication', 0, 'apifyApi');
	if (authentication !== 'apifyApi') return false;
	const credential: { __aiGatewayManaged?: unknown } | undefined =
		this.getNode().credentials?.apifyApi;
	return credential?.__aiGatewayManaged === true;
}

/**
 * A list parameter as trimmed, non-empty strings: one per line in a text field, or an array,
 * which AI Agent tool calls sometimes send.
 */
export function toStringList(value: unknown): string[] {
	const entries = Array.isArray(value) ? value : String(value ?? '').split(/\r?\n/);
	return entries.map((entry) => String(entry ?? '').trim()).filter((entry) => entry.length > 0);
}

/** Rounds a USD amount up to a millionth, dropping float noise without going under it. */
function roundUpUsd(amount: number): number {
	return Math.ceil(Number((amount * 1e6).toFixed(3))) / 1e6;
}

function toCount(value: unknown, limit: UseCaseLimit, clamp: boolean): number {
	const number = Number(value);
	const count = Math.max(limit.min, Number.isFinite(number) ? Math.floor(number) : limit.default);
	return clamp ? Math.min(count, limit.hardMax) : count;
}

const MAX_APIFY_MESSAGE_LENGTH = 500;

/**
 * Apify rejects an input the Actor's schema doesn't accept with a 400 naming the field, but n8n
 * headlines "Bad request - please check your parameters" and puts Apify's message in a smaller description that `continueOnFail` output and AI tool results leave out. Rebuilds that error with Apify's
 * message. Other errors keep what `apiRequest` made of them, such as the token and approval
 * messages.
 */
function withInvalidInputMessage(node: INode, error: any): Error {
	const body = error?.context?.data ?? error?.response?.body;
	// Apify lists every allowed value of an enum field, which can run to thousands of them.
	const apifyMessage = getErrorFromBody(body).message?.slice(0, MAX_APIFY_MESSAGE_LENGTH);
	if (!apifyMessage || String(error?.httpCode) !== '400') return toNodeApiError(node, error);
	// The message goes in the options: n8n replaces one set on the response when there's an httpCode.
	return new NodeApiError(
		node,
		{ message: apifyMessage },
		{ message: apifyMessage, httpCode: '400' },
	);
}

/**
 * Runs a use-case Actor for item `i` and returns its dataset items. In gateway mode the counts
 * are clamped to their `hardMax` and the run is capped at the spec's charge estimate.
 */
export async function executeUseCase(
	this: IExecuteFunctions,
	spec: UseCaseSpec,
	i: number,
): Promise<INodeExecutionData[]> {
	const gatewayManaged = isGatewayManaged.call(this);

	const params: IDataObject = {};
	for (const name of spec.parameters) {
		params[name] = this.getNodeParameter(name, i) as IDataObject[string];
	}
	for (const limit of [spec.maxResults, ...(spec.extraLimits ?? [])]) {
		const value = this.getNodeParameter(limit.parameter, i, limit.default);
		params[limit.parameter] = toCount(value, limit, gatewayManaged);
	}

	let input: IDataObject;
	try {
		input = spec.buildInput(params);
	} catch (error) {
		throw new NodeOperationError(this.getNode(), (error as Error).message, { itemIndex: i });
	}

	const qs: IDataObject = { waitForFinish: 0 };
	if (gatewayManaged) qs.maxTotalChargeUsd = roundUpUsd(spec.estimateMaxChargeUsd(input));

	let run;
	try {
		run = await apiRequest.call(this, {
			method: 'POST',
			uri: apiPath`/v2/acts/${spec.actorId}/runs`,
			body: input,
			qs,
		});
	} catch (error) {
		throw withInvalidInputMessage(this.getNode(), error);
	}
	const runId = run?.data?.id;
	if (!runId) {
		throw new NodeApiError(this.getNode(), {
			message: `Run ID not found after running the actor`,
		});
	}

	const lastRunData = await pollRunStatus.call(this, runId);
	if (lastRunData?.status !== 'SUCCEEDED') {
		throw new NodeApiError(this.getNode(), {
			message: `Run ${runId} did not finish with status SUCCEEDED. Run status: ${lastRunData?.status}`,
		});
	}
	if (!lastRunData?.defaultDatasetId) {
		throw new NodeApiError(this.getNode(), {
			message: `Run ${runId} did not create a dataset`,
		});
	}

	const datasetItems = await apiRequest.call(this, {
		method: 'GET',
		uri: apiPath`/v2/datasets/${lastRunData.defaultDatasetId}/items`,
		qs: { format: 'json', limit: spec.getMaxItems(input) },
		timeout: consts.DATASET_REQUEST_TIMEOUT_MS,
	});

	return this.helpers.returnJsonArray(datasetItems);
}
