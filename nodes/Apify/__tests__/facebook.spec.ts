import nock from 'nock';
import { Apify } from '../Apify.node';
import { executeWorkflow } from './utils/executeWorkflow';
import { CredentialsHelper } from './utils/credentialHelper';
import { getRunTaskDataByNodeName, getTaskArrayData } from './utils/getNodeResultData';
import * as fixtures from './utils/fixtures';
import getPagePostsWorkflow from './workflows/facebook/get-page-posts.workflow.json';
import searchAdLibraryWorkflow from './workflows/facebook/search-ad-library.workflow.json';

const API = 'https://api.apify.com';
const PAGE_POSTS_RUNS = '/v2/acts/apify~facebook-posts-scraper/runs';
const AD_LIBRARY_RUNS = '/v2/acts/apify~facebook-ads-scraper/runs';
// The posts Actor's start fee is flat per run.
const POSTS_START_FEE_USD = 0.001;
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
		.reply(200, [{ text: 'First' }, { text: 'Second' }]);
	return startedRun;
};

const PAGE_URLS = [
	{ url: 'https://www.facebook.com/humansofnewyork' },
	{ url: 'https://www.facebook.com/nasa' },
];
const AD_URLS = [
	{ url: 'https://www.facebook.com/SHEINOFFICIAL' },
	{ url: 'https://www.facebook.com/nike' },
];

describe('Facebook use-case operations', () => {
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
		const facebookProperties = properties.filter((property) =>
			property.displayOptions?.show?.resource?.includes('Facebook'),
		);

		it('should list Facebook in the Resource select on every node version', () => {
			const resourceSelect = properties.find((property) => property.name === 'resource');
			expect(resourceSelect?.displayOptions).toBeUndefined();
			expect(resourceSelect?.options).toEqual(
				expect.arrayContaining([expect.objectContaining({ value: 'Facebook' })]),
			);
			facebookProperties.forEach((property) =>
				expect(property.displayOptions?.show?.['@version']).toBeUndefined(),
			);
		});

		it('should keep the operation values n8n allowlists for Gateway credits', () => {
			const operationSelect = facebookProperties.find((property) => property.name === 'operation');
			expect(operationSelect?.options?.map((option: any) => option.value)).toEqual([
				'Get page posts',
				'Search ad library',
			]);
		});

		it('should not expose maxTotalChargeUsd, since gateway mode sets the cap itself', () => {
			expect(
				facebookProperties.filter((property) => property.name === 'maxTotalChargeUsd'),
			).toEqual([]);
		});

		it('should not use resource locators or option loaders, which need the Apify API', () => {
			facebookProperties.forEach((property) => {
				expect(property.type).not.toBe('resourceLocator');
				expect(property.typeOptions?.loadOptionsMethod).toBeUndefined();
			});
		});
	});

	describe('Get page posts', () => {
		it('should send the Actor input without a charge cap and read the posts it asked for', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 40); // 20 posts x 2 pages
			scope
				.post(PAGE_POSTS_RUNS, { startUrls: PAGE_URLS, resultsLimit: 20, captionText: false })
				.query({ waitForFinish: 0 })
				.reply(201, startedRun);

			const { executionData } = await executeWorkflow({
				credentialsHelper,
				workflow: getPagePostsWorkflow,
			});

			const [nodeResult] = getRunTaskDataByNodeName(executionData, 'Get page posts');
			expect(nodeResult.executionStatus).toBe('success');
			expect(getTaskArrayData(nodeResult)).toEqual([
				{ json: { text: 'First' }, pairedItem: { item: 0 } },
				{ json: { text: 'Second' }, pairedItem: { item: 0 } },
			]);
			expect(scope.isDone()).toBe(true);
		});

		it('should send counts above the hard max as they are outside gateway mode', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 1000);
			scope
				.post(PAGE_POSTS_RUNS, (body) => body.resultsLimit === 500)
				.query({ waitForFinish: 0 })
				.reply(201, startedRun);

			await executeWorkflow({
				credentialsHelper,
				workflow: withNode(getPagePostsWorkflow, { maxPosts: 500 }),
			});

			expect(scope.isDone()).toBe(true);
		});

		it('should clamp the count and cap the charge including the date filter in gateway mode', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 200); // 100 posts x 2 pages
			// 200 posts x ($0.004 + $0.001 date filter) + flat start fee
			const maxTotalChargeUsd = 200 * (0.004 + 0.001) + POSTS_START_FEE_USD;
			scope
				.post(PAGE_POSTS_RUNS, {
					startUrls: PAGE_URLS,
					resultsLimit: 100,
					onlyPostsNewerThan: '2024-01-01',
					onlyPostsOlderThan: '2024-12-31',
					captionText: true,
				})
				.query({ waitForFinish: 0, maxTotalChargeUsd: usd(maxTotalChargeUsd) })
				.reply(201, startedRun);

			const workflow = withNode(
				getPagePostsWorkflow,
				{
					maxPosts: 500,
					options: {
						newerThan: '2024-01-01',
						olderThan: '2024-12-31',
						includeTranscript: true,
					},
				},
				GATEWAY_CREDENTIALS,
			);
			const { executionData } = await executeWorkflow({ credentialsHelper, workflow });

			const [nodeResult] = getRunTaskDataByNodeName(executionData, 'Get page posts');
			expect(nodeResult.executionStatus).toBe('success');
			expect(scope.isDone()).toBe(true);
		});

		it('should add the date filter price when only one date is set', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 40);
			scope
				.post(PAGE_POSTS_RUNS, (body) => body.onlyPostsNewerThan === '3 months')
				.query({ waitForFinish: 0, maxTotalChargeUsd: usd(40 * 0.005 + POSTS_START_FEE_USD) })
				.reply(201, startedRun);

			await executeWorkflow({
				credentialsHelper,
				workflow: withNode(
					getPagePostsWorkflow,
					{ options: { newerThan: '3 months' } },
					GATEWAY_CREDENTIALS,
				),
			});

			expect(scope.isDone()).toBe(true);
		});

		it('should cap only the base post price and start fee when no date filter is on', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 40);
			scope
				.post(PAGE_POSTS_RUNS)
				.query({ waitForFinish: 0, maxTotalChargeUsd: usd(40 * 0.004 + POSTS_START_FEE_USD) })
				.reply(201, startedRun);

			await executeWorkflow({
				credentialsHelper,
				workflow: withNode(getPagePostsWorkflow, {}, GATEWAY_CREDENTIALS),
			});

			expect(scope.isDone()).toBe(true);
		});

		it('should ask for a page URL before starting a run', async () => {
			const scope = nock(API);

			await expect(
				executeWorkflow({
					credentialsHelper,
					workflow: withNode(getPagePostsWorkflow, { pageUrls: ' \n ' }),
				}),
			).rejects.toThrow('Enter at least one Facebook page URL');
			expect(scope.isDone()).toBe(true);
		});
	});

	describe('Search ad library', () => {
		const FIXED_INPUT = {
			enrichWithEcommerceData: false,
			onlyTotal: false,
			includeAboutPage: false,
			isDetailsPerAd: false,
		};

		it('should send the Actor input without a charge cap and read the ads it asked for', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 40); // 20 ads x 2 URLs
			scope
				.post(AD_LIBRARY_RUNS, {
					startUrls: AD_URLS,
					resultsLimit: 20,
					activeStatus: '',
					...FIXED_INPUT,
				})
				.query({ waitForFinish: 0 })
				.reply(201, startedRun);

			const { executionData } = await executeWorkflow({
				credentialsHelper,
				workflow: searchAdLibraryWorkflow,
			});

			const [nodeResult] = getRunTaskDataByNodeName(executionData, 'Search ad library');
			expect(nodeResult.executionStatus).toBe('success');
			expect(getTaskArrayData(nodeResult)).toHaveLength(2);
			expect(scope.isDone()).toBe(true);
		});

		it('should send counts above the hard max as they are outside gateway mode', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 1000);
			scope
				.post(AD_LIBRARY_RUNS, (body) => body.resultsLimit === 500)
				.query({ waitForFinish: 0 })
				.reply(201, startedRun);

			await executeWorkflow({
				credentialsHelper,
				workflow: withNode(searchAdLibraryWorkflow, { maxAds: 500 }),
			});

			expect(scope.isDone()).toBe(true);
		});

		it('should clamp the count and cap the charge at the ad price in gateway mode', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 400); // 200 ads x 2 URLs
			scope
				.post(AD_LIBRARY_RUNS, {
					startUrls: AD_URLS,
					resultsLimit: 200,
					activeStatus: 'active',
					onlyAdsNewerThan: '2024-01-01',
					onlyAdsOlderThan: '2024-12-31',
					...FIXED_INPUT,
				})
				.query({ waitForFinish: 0, maxTotalChargeUsd: usd(400 * 0.005) })
				.reply(201, startedRun);

			const workflow = withNode(
				searchAdLibraryWorkflow,
				{
					maxAds: 500,
					options: {
						activeStatus: 'active',
						newerThan: '2024-01-01',
						olderThan: '2024-12-31',
					},
				},
				GATEWAY_CREDENTIALS,
			);
			const { executionData } = await executeWorkflow({ credentialsHelper, workflow });

			const [nodeResult] = getRunTaskDataByNodeName(executionData, 'Search ad library');
			expect(nodeResult.executionStatus).toBe('success');
			expect(scope.isDone()).toBe(true);
		});

		it('should ask for a URL before starting a run', async () => {
			const scope = nock(API);

			await expect(
				executeWorkflow({
					credentialsHelper,
					workflow: withNode(searchAdLibraryWorkflow, { adUrls: '' }),
				}),
			).rejects.toThrow('Enter at least one Ad Library URL or Facebook page URL');
			expect(scope.isDone()).toBe(true);
		});
	});
});
