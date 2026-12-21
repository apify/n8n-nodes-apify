import nock from 'nock';
import { Apify } from '../Apify.node';
import { executeWorkflow } from './utils/executeWorkflow';
import { CredentialsHelper } from './utils/credentialHelper';
import { getRunTaskDataByNodeName, getTaskArrayData } from './utils/getNodeResultData';
import * as fixtures from './utils/fixtures';
import searchGoogleWorkflow from './workflows/google-search/search-google.workflow.json';

const API = 'https://api.apify.com';
const SEARCH_GOOGLE_RUNS = '/v2/acts/apify~google-search-scraper/runs';
// Worst-case start fee: $0.00005 per GB at the 32 GB the estimate assumes.
const START_FEE_USD = 0.0016;
// The node rounds the cap to a millionth of a dollar, dropping float noise.
const usd = (amount: number) => Number(amount.toFixed(6));

const GATEWAY_CREDENTIALS = {
	apifyApi: { id: null, name: 'Apify (Gateway credits)', __aiGatewayManaged: true },
};

const withNode = (
	workflow: any,
	parameters: Record<string, unknown>,
	credentials?: Record<string, unknown>,
) => ({
	...workflow,
	nodes: workflow.nodes.map((node: any) => ({
		...node,
		parameters: { ...node.parameters, ...parameters },
		...(credentials && { credentials }),
	})),
});

/** Answers the run start, one poll with `finishedRun`, and the dataset read with `limit`. */
const mockRun = (
	scope: nock.Scope,
	limit: number,
	finishedRun: any = fixtures.getSuccessRunResult(),
) => {
	const startedRun = fixtures.runActorResult();
	scope
		.get(`/v2/actor-runs/${startedRun.data.id}`)
		.reply(200, finishedRun)
		.get(`/v2/datasets/${finishedRun.data.defaultDatasetId}/items`)
		.query({ format: 'json', limit })
		.reply(200, [
			{ searchQuery: { term: 'best coffee grinder' } },
			{ searchQuery: { term: 'espresso machine' } },
		]);
	return startedRun;
};

const SEARCH_GOOGLE_FIXED_INPUT = {
	aiOverview: { scrapeFullAiOverview: false },
	aiModeSearch: { enableAiMode: false },
	geminiSearch: { enableGemini: false },
	perplexitySearch: { enablePerplexity: false },
	chatGptSearch: { enableChatGpt: false },
	copilotSearch: { enableCopilot: false },
	focusOnPaidAds: false,
	websiteContentScraper: { enable: false },
	maximumLeadsEnrichmentRecords: 0,
	verifyLeadsEnrichmentEmails: false,
};

describe('Google Search use-case operations', () => {
	let credentialsHelper: CredentialsHelper;

	beforeAll(() => nock.disableNetConnect());
	afterAll(() => {
		nock.cleanAll();
		nock.enableNetConnect();
	});

	beforeEach(() => {
		nock.cleanAll();
		credentialsHelper = new CredentialsHelper({
			apifyApi: { apiToken: 'test-token', baseUrl: API },
			apifyOAuth2Api: {},
		});
	});

	describe('description', () => {
		const properties = new Apify().description.properties;
		const googleSearchProperties = properties.filter((property) =>
			property.displayOptions?.show?.resource?.includes('Google Search'),
		);

		it('should list Google Search in the Resource select on every node version', () => {
			const resourceSelect = properties.find((property) => property.name === 'resource');
			expect(resourceSelect?.displayOptions).toBeUndefined();
			expect(resourceSelect?.options).toEqual(
				expect.arrayContaining([expect.objectContaining({ value: 'Google Search' })]),
			);
			googleSearchProperties.forEach((property) =>
				expect(property.displayOptions?.show?.['@version']).toBeUndefined(),
			);
		});

		it('should keep the operation values n8n allowlists for Gateway credits', () => {
			const operationSelect = googleSearchProperties.find(
				(property) => property.name === 'operation',
			);
			expect(operationSelect?.options?.map((option: any) => option.value)).toEqual([
				'Search Google',
			]);
		});

		it('should not expose maxTotalChargeUsd, since gateway mode sets the cap itself', () => {
			expect(
				googleSearchProperties.filter((property) => property.name === 'maxTotalChargeUsd'),
			).toEqual([]);
		});

		it('should not use resource locators or option loaders, which need the Apify API', () => {
			googleSearchProperties.forEach((property) => {
				expect(property.type).not.toBe('resourceLocator');
				expect(property.typeOptions?.loadOptionsMethod).toBeUndefined();
			});
		});
	});

	describe('Search Google', () => {
		it('should send the Actor input without a charge cap and read one item per results page', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 2); // 1 page x 2 search terms
			scope
				.post(SEARCH_GOOGLE_RUNS, {
					queries: 'best coffee grinder\nespresso machine',
					maxPagesPerQuery: 1,
					...SEARCH_GOOGLE_FIXED_INPUT,
				})
				.query({ waitForFinish: 0 })
				.reply(201, startedRun);

			const { executionData } = await executeWorkflow({
				credentialsHelper,
				workflow: searchGoogleWorkflow,
			});

			const [nodeResult] = getRunTaskDataByNodeName(executionData, 'Search Google');
			expect(nodeResult.executionStatus).toBe('success');
			expect(getTaskArrayData(nodeResult)).toHaveLength(2);
			expect(scope.isDone()).toBe(true);
		});

		it('should send country and language and counts above the hard max outside gateway mode', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 20);
			scope
				.post(
					SEARCH_GOOGLE_RUNS,
					(body) =>
						body.maxPagesPerQuery === 10 &&
						body.countryCode === 'de' &&
						body.searchLanguage === 'de',
				)
				.query({ waitForFinish: 0 })
				.reply(201, startedRun);

			await executeWorkflow({
				credentialsHelper,
				workflow: withNode(searchGoogleWorkflow, {
					maxPages: 10,
					options: { country: 'DE', searchLanguage: 'de' },
				}),
			});

			expect(scope.isDone()).toBe(true);
		});

		it('should keep the case of zh-CN and map the legacy Hebrew code', async () => {
			for (const [searchLanguage, expected] of [
				['zh-cn', 'zh-CN'],
				['ZH-TW', 'zh-TW'],
				['he', 'iw'],
			]) {
				const scope = nock(API);
				const startedRun = mockRun(scope, 2);
				scope
					.post(SEARCH_GOOGLE_RUNS, (body) => body.searchLanguage === expected)
					.query({ waitForFinish: 0 })
					.reply(201, startedRun);

				await executeWorkflow({
					credentialsHelper,
					workflow: withNode(searchGoogleWorkflow, { options: { searchLanguage } }),
				});

				expect(scope.isDone()).toBe(true);
			}
		});

		it.each([
			[{ country: 'uk' }, 'Country "uk" is not supported'],
			[{ country: 'Germany' }, 'Country "Germany" is not supported'],
			[{ searchLanguage: 'lang_en' }, 'Search language "lang_en" is not supported'],
		])('should reject %j before starting a run', async (options, message) => {
			const scope = nock(API);

			await expect(
				executeWorkflow({
					credentialsHelper,
					workflow: withNode(searchGoogleWorkflow, { options }),
				}),
			).rejects.toThrow(message);
			expect(scope.isDone()).toBe(true);
		});

		it('should clamp the pages and cap the charge at the estimate in gateway mode', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 10); // 5 pages x 2 search terms
			// 10 results pages x $0.0025 + start fee
			scope
				.post(SEARCH_GOOGLE_RUNS, (body) => body.maxPagesPerQuery === 5)
				.query({ waitForFinish: 0, maxTotalChargeUsd: usd(10 * 0.0025 + START_FEE_USD) })
				.reply(201, startedRun);

			const { executionData } = await executeWorkflow({
				credentialsHelper,
				workflow: withNode(searchGoogleWorkflow, { maxPages: 50 }, GATEWAY_CREDENTIALS),
			});

			const [nodeResult] = getRunTaskDataByNodeName(executionData, 'Search Google');
			expect(nodeResult.executionStatus).toBe('success');
			expect(scope.isDone()).toBe(true);
		});

		it('should not treat an OAuth2 node as gateway-managed', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 20);
			scope
				.post(SEARCH_GOOGLE_RUNS, (body) => body.maxPagesPerQuery === 10)
				.query({ waitForFinish: 0 })
				.reply(201, startedRun);

			await executeWorkflow({
				credentialsHelper,
				workflow: withNode(
					searchGoogleWorkflow,
					{ authentication: 'apifyOAuth2Api', maxPages: 10 },
					GATEWAY_CREDENTIALS,
				),
			});

			expect(scope.isDone()).toBe(true);
		});

		it('should throw when the run does not succeed', async () => {
			const scope = nock(API);
			const startedRun = fixtures.runActorResult();
			scope
				.post(SEARCH_GOOGLE_RUNS)
				.query(true)
				.reply(201, startedRun)
				.get(`/v2/actor-runs/${startedRun.data.id}`)
				.reply(200, fixtures.getLastRunResult({ status: 'FAILED' }));

			await expect(
				executeWorkflow({ credentialsHelper, workflow: searchGoogleWorkflow }),
			).rejects.toThrow(/Run .* did not finish with status SUCCEEDED. Run status: FAILED/);
			expect(scope.isDone()).toBe(true);
		});

		it('should ask for a search term before starting a run', async () => {
			const scope = nock(API);

			await expect(
				executeWorkflow({
					credentialsHelper,
					workflow: withNode(searchGoogleWorkflow, { searchTerms: ' \n ' }),
				}),
			).rejects.toThrow('Enter at least one search term');
			expect(scope.isDone()).toBe(true);
		});
	});
});
