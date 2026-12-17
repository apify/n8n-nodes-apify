import nock from 'nock';
import { Apify } from '../Apify.node';
import { executeWorkflow } from './utils/executeWorkflow';
import { CredentialsHelper } from './utils/credentialHelper';
import { getRunTaskDataByNodeName, getTaskArrayData } from './utils/getNodeResultData';
import * as fixtures from './utils/fixtures';
import crawlWebsiteWorkflow from './workflows/websites/crawl-website.workflow.json';
import getPageContentWorkflow from './workflows/websites/get-page-content.workflow.json';

const API = 'https://api.apify.com';
const WEB_CRAWL_RUNS = '/v2/acts/apify~web-crawl/runs';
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
		.reply(200, [{ url: 'https://docs.apify.com/academy', text: 'Academy' }]);
	return startedRun;
};

const FIXED_INPUT = {
	htmlTransformer: 'readableText',
	proxyConfiguration: { useApifyProxy: true },
};

describe('Websites use-case operations', () => {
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
		const websitesProperties = properties.filter((property) =>
			property.displayOptions?.show?.resource?.includes('Websites'),
		);

		it('should list Websites in the Resource select on every node version', () => {
			const resourceSelect = properties.find((property) => property.name === 'resource');
			expect(resourceSelect?.displayOptions).toBeUndefined();
			expect(resourceSelect?.options).toEqual(
				expect.arrayContaining([expect.objectContaining({ value: 'Websites' })]),
			);
			websitesProperties.forEach((property) =>
				expect(property.displayOptions?.show?.['@version']).toBeUndefined(),
			);
		});

		it('should keep the operation values n8n allowlists for Gateway credits', () => {
			const operationSelect = websitesProperties.find((property) => property.name === 'operation');
			expect(operationSelect?.options?.map((option: any) => option.value)).toEqual([
				'Crawl website',
				'Get page content',
			]);
		});

		it('should not expose maxTotalChargeUsd, since gateway mode sets the cap itself', () => {
			expect(
				websitesProperties.filter((property) => property.name === 'maxTotalChargeUsd'),
			).toEqual([]);
		});

		it('should not use resource locators or option loaders, which need the Apify API', () => {
			websitesProperties.forEach((property) => {
				expect(property.type).not.toBe('resourceLocator');
				expect(property.typeOptions?.loadOptionsMethod).toBeUndefined();
			});
		});
	});

	describe('Crawl website', () => {
		it('should send the Actor input without a charge cap and read the pages it asked for', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 10);
			scope
				.post(WEB_CRAWL_RUNS, {
					startUrls: [{ url: 'https://docs.apify.com/academy' }, { url: 'https://blog.apify.com' }],
					crawlerType: 'cheerio',
					maxResults: 10,
					maxCrawlDepth: 20,
					includeUrlGlobs: [],
					excludeUrlGlobs: [],
					...FIXED_INPUT,
				})
				.query({ waitForFinish: 0 })
				.reply(201, startedRun);

			const { executionData } = await executeWorkflow({
				credentialsHelper,
				workflow: crawlWebsiteWorkflow,
			});

			const [nodeResult] = getRunTaskDataByNodeName(executionData, 'Crawl website');
			expect(nodeResult.executionStatus).toBe('success');
			expect(getTaskArrayData(nodeResult)).toEqual([
				{
					json: { url: 'https://docs.apify.com/academy', text: 'Academy' },
					pairedItem: { item: 0 },
				},
			]);
			expect(scope.isDone()).toBe(true);
		});

		it('should send counts above the hard max as they are outside gateway mode', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 500);
			scope
				.post(WEB_CRAWL_RUNS, (body) => body.maxResults === 500 && body.maxCrawlDepth === 50)
				.query({ waitForFinish: 0 })
				.reply(201, startedRun);

			await executeWorkflow({
				credentialsHelper,
				workflow: withNode(crawlWebsiteWorkflow, { maxResults: 500, maxCrawlDepth: 50 }),
			});

			expect(scope.isDone()).toBe(true);
		});

		it('should clamp the counts and cap the charge at the basic page price in gateway mode', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 100);
			scope
				.post(WEB_CRAWL_RUNS, {
					startUrls: [{ url: 'https://docs.apify.com/academy' }, { url: 'https://blog.apify.com' }],
					crawlerType: 'cheerio',
					maxResults: 100,
					maxCrawlDepth: 20,
					includeUrlGlobs: ['https://docs.apify.com/**'],
					excludeUrlGlobs: ['**/changelog/**', '**/legacy/**'],
					...FIXED_INPUT,
				})
				.query({ waitForFinish: 0, maxTotalChargeUsd: usd(100 * 0.0015) })
				.reply(201, startedRun);

			const { executionData } = await executeWorkflow({
				credentialsHelper,
				workflow: withNode(
					crawlWebsiteWorkflow,
					{
						maxResults: 500,
						maxCrawlDepth: 50,
						options: {
							includeUrlGlobs: 'https://docs.apify.com/**',
							excludeUrlGlobs: '**/changelog/**\n**/legacy/**',
						},
					},
					GATEWAY_CREDENTIALS,
				),
			});

			const [nodeResult] = getRunTaskDataByNodeName(executionData, 'Crawl website');
			expect(nodeResult.executionStatus).toBe('success');
			expect(scope.isDone()).toBe(true);
		});

		it('should cap the charge at the browser page price for the Browser crawler', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 10);
			scope
				.post(WEB_CRAWL_RUNS, (body) => body.crawlerType === 'playwright:firefox')
				.query({ waitForFinish: 0, maxTotalChargeUsd: usd(10 * 0.0038) })
				.reply(201, startedRun);

			await executeWorkflow({
				credentialsHelper,
				workflow: withNode(crawlWebsiteWorkflow, { crawlerType: 'browser' }, GATEWAY_CREDENTIALS),
			});

			expect(scope.isDone()).toBe(true);
		});

		it('should accept start URLs as an array, as AI Agent tool calls may send them', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 10);
			scope
				.post(
					WEB_CRAWL_RUNS,
					(body) => body.startUrls.length === 1 && body.startUrls[0].url === 'https://apify.com',
				)
				.query({ waitForFinish: 0 })
				.reply(201, startedRun);

			await executeWorkflow({
				credentialsHelper,
				workflow: withNode(crawlWebsiteWorkflow, { startUrls: ['https://apify.com'] }),
			});

			expect(scope.isDone()).toBe(true);
		});

		it('should ask for a start URL before starting a run', async () => {
			const scope = nock(API);

			await expect(
				executeWorkflow({
					credentialsHelper,
					workflow: withNode(crawlWebsiteWorkflow, { startUrls: ' \n ' }),
				}),
			).rejects.toThrow('Enter at least one URL');
			expect(scope.isDone()).toBe(true);
		});

		it('should reject a start URL without a scheme before starting a run', async () => {
			const scope = nock(API);

			await expect(
				executeWorkflow({
					credentialsHelper,
					workflow: withNode(crawlWebsiteWorkflow, { startUrls: 'apify.com' }),
				}),
			).rejects.toThrow('URLs must start with http:// or https://');
			expect(scope.isDone()).toBe(true);
		});
	});

	describe('Get page content', () => {
		const PAGE_INPUT = {
			startUrls: [{ url: 'https://docs.apify.com/academy' }],
			crawlerType: 'cheerio',
			maxResults: 1,
			maxCrawlDepth: 0,
			includeUrlGlobs: [],
			excludeUrlGlobs: [],
			...FIXED_INPUT,
		};

		it('should fetch just that page, without a charge cap', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 1);
			scope.post(WEB_CRAWL_RUNS, PAGE_INPUT).query({ waitForFinish: 0 }).reply(201, startedRun);

			const { executionData } = await executeWorkflow({
				credentialsHelper,
				workflow: getPageContentWorkflow,
			});

			const [nodeResult] = getRunTaskDataByNodeName(executionData, 'Get page content');
			expect(nodeResult.executionStatus).toBe('success');
			expect(getTaskArrayData(nodeResult)).toHaveLength(1);
			expect(scope.isDone()).toBe(true);
		});

		it('should cap the charge at one basic page in gateway mode', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 1);
			scope
				.post(WEB_CRAWL_RUNS, PAGE_INPUT)
				.query({ waitForFinish: 0, maxTotalChargeUsd: 0.0015 })
				.reply(201, startedRun);

			await executeWorkflow({
				credentialsHelper,
				workflow: withNode(getPageContentWorkflow, {}, GATEWAY_CREDENTIALS),
			});

			expect(scope.isDone()).toBe(true);
		});

		it('should cap the charge at one browser page for the Browser crawler in gateway mode', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 1);
			scope
				.post(WEB_CRAWL_RUNS, { ...PAGE_INPUT, crawlerType: 'playwright:firefox' })
				.query({ waitForFinish: 0, maxTotalChargeUsd: 0.0038 })
				.reply(201, startedRun);

			await executeWorkflow({
				credentialsHelper,
				workflow: withNode(
					getPageContentWorkflow,
					{ options: { crawlerType: 'browser' } },
					GATEWAY_CREDENTIALS,
				),
			});

			expect(scope.isDone()).toBe(true);
		});

		it('should ask for a URL before starting a run', async () => {
			const scope = nock(API);

			await expect(
				executeWorkflow({
					credentialsHelper,
					workflow: withNode(getPageContentWorkflow, { url: '' }),
				}),
			).rejects.toThrow('Enter at least one URL');
			expect(scope.isDone()).toBe(true);
		});
	});
});
