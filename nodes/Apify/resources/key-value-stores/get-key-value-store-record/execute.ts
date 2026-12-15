import {
	IExecuteFunctions,
	IHttpRequestMethods,
	INodeExecutionData,
	NodeOperationError,
} from 'n8n-workflow';
import {
	apiPath,
	getBaseUrls,
	isAuthError,
	retryWithExponentialBackoff,
	toNodeApiError,
	withAuthErrorMessage,
} from '../../genericFunctions';

export async function getKeyValueStoreRecord(
	this: IExecuteFunctions,
	i: number,
): Promise<INodeExecutionData> {
	const storeId = this.getNodeParameter('storeId', i) as { value: string };
	const recordKey = this.getNodeParameter('recordKey', i) as { value: string };

	if (!storeId || !recordKey) {
		throw new NodeOperationError(this.getNode(), 'Store ID and Record Key are required');
	}

	const authenticationMethod = this.getNodeParameter('authentication', i) as string;
	try {
		const { apiBaseUrl } = await getBaseUrls.call(this);
		const apiCallFn = () =>
			this.helpers.httpRequestWithAuthentication.call(this, authenticationMethod, {
				method: 'GET' as IHttpRequestMethods,
				url: apiBaseUrl + apiPath`/v2/key-value-stores/${storeId.value}/records/${recordKey.value}`,
				headers: {
					'x-apify-integration-platform': 'n8n',
				},
				returnFullResponse: true,
				encoding: 'arraybuffer',
			});
		const apiResult = await retryWithExponentialBackoff.call(this, apiCallFn);

		if (!apiResult) {
			return { json: {} };
		}

		const contentType = apiResult.headers['content-type'] as string;
		const value = apiResult.body;

		const resultBase = {
			storeId: storeId.value,
			recordKey: recordKey.value,
			contentType,
		};

		// If not JSON or text, treat as binary
		if (
			contentType &&
			!contentType.startsWith('application/json') &&
			!contentType.startsWith('text/')
		) {
			const fileName = recordKey.value || apiResult.key || 'file';

			const binaryData = await this.helpers.prepareBinaryData(value, fileName, contentType);
			return {
				json: { ...resultBase },
				binary: { data: binaryData },
			};
		}

		// Always get data from buffer for text or JSON
		const buffer = value;
		let finalData: any;
		if (contentType && contentType.startsWith('application/json')) {
			try {
				finalData = JSON.parse(buffer.toString('utf8'));
			} catch {
				finalData = buffer.toString('utf8');
			}
		} else if (contentType && contentType.startsWith('text/')) {
			finalData = buffer.toString('utf8');
		} else {
			// fallback: return as base64 string
			finalData = buffer.toString('base64');
		}

		return { json: { ...resultBase, data: finalData } };
	} catch (error) {
		if (isAuthError(error)) {
			throw withAuthErrorMessage(this.getNode(), error, authenticationMethod);
		}
		throw toNodeApiError(this.getNode(), error);
	}
}
