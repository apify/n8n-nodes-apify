import nock from 'nock';
import { Apify } from '../Apify.node';
import { executeWorkflow } from './utils/executeWorkflow';
import { CredentialsHelper } from './utils/credentialHelper';
import { getRunTaskDataByNodeName, getTaskArrayData } from './utils/getNodeResultData';
import * as fixtures from './utils/fixtures';
import searchJobsWorkflow from './workflows/indeed/search-jobs.workflow.json';

const API = 'https://api.apify.com';
const SEARCH_JOBS_RUNS = '/v2/acts/misceres~indeed-scraper/runs';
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
		.reply(200, [{ positionName: 'Web Developer' }, { positionName: 'Frontend Developer' }]);
	return startedRun;
};

describe('Indeed use-case operations', () => {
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
		const indeedProperties = properties.filter((property) =>
			property.displayOptions?.show?.resource?.includes('Indeed'),
		);

		it('should list Indeed in the Resource select on every node version', () => {
			const resourceSelect = properties.find((property) => property.name === 'resource');
			expect(resourceSelect?.displayOptions).toBeUndefined();
			expect(resourceSelect?.options).toEqual(
				expect.arrayContaining([expect.objectContaining({ value: 'Indeed' })]),
			);
			indeedProperties.forEach((property) =>
				expect(property.displayOptions?.show?.['@version']).toBeUndefined(),
			);
		});

		it('should keep the operation values n8n allowlists for Gateway credits', () => {
			const operationSelect = indeedProperties.find((property) => property.name === 'operation');
			expect(operationSelect?.options?.map((option: any) => option.value)).toEqual(['Search jobs']);
		});

		it('should not expose maxTotalChargeUsd, since gateway mode sets the cap itself', () => {
			expect(indeedProperties.filter((property) => property.name === 'maxTotalChargeUsd')).toEqual(
				[],
			);
		});

		it('should not use resource locators or option loaders, which need the Apify API', () => {
			indeedProperties.forEach((property) => {
				expect(property.type).not.toBe('resourceLocator');
				expect(property.typeOptions?.loadOptionsMethod).toBeUndefined();
			});
		});
	});

	describe('Search jobs', () => {
		it('should send the Actor input without a charge cap and read the jobs it asked for', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 20); // 20 jobs x 1 keyword search
			scope
				.post(SEARCH_JOBS_RUNS, {
					maxItemsPerSearch: 20,
					position: 'web developer',
					location: 'San Francisco',
					country: 'US',
					startUrls: [],
					parseCompanyDetails: false,
					saveOnlyUniqueItems: true,
				})
				.query({ waitForFinish: 0 })
				.reply(201, startedRun);

			const { executionData } = await executeWorkflow({
				credentialsHelper,
				workflow: searchJobsWorkflow,
			});

			const [nodeResult] = getRunTaskDataByNodeName(executionData, 'Search jobs');
			expect(nodeResult.executionStatus).toBe('success');
			expect(getTaskArrayData(nodeResult)).toEqual([
				{ json: { positionName: 'Web Developer' }, pairedItem: { item: 0 } },
				{ json: { positionName: 'Frontend Developer' }, pairedItem: { item: 0 } },
			]);
			expect(scope.isDone()).toBe(true);
		});

		it('should send counts above the hard max as they are outside gateway mode', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 500);
			scope
				.post(SEARCH_JOBS_RUNS, (body) => body.maxItemsPerSearch === 500)
				.query({ waitForFinish: 0 })
				.reply(201, startedRun);

			await executeWorkflow({
				credentialsHelper,
				workflow: withNode(searchJobsWorkflow, { maxJobs: 500 }),
			});

			expect(scope.isDone()).toBe(true);
		});

		it('should clamp the count and cap the charge for the keyword search and every start URL in gateway mode', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 300); // 100 jobs x (1 keyword search + 2 start URLs)
			const maxTotalChargeUsd = 300 * 0.005;
			scope
				.post(SEARCH_JOBS_RUNS, {
					maxItemsPerSearch: 100,
					position: 'web developer',
					location: 'San Francisco',
					country: 'GB',
					startUrls: [
						{ url: 'https://www.indeed.com/cmp/Google/jobs' },
						{ url: 'https://www.indeed.com/jobs?q=nurse&fromage=3' },
					],
					parseCompanyDetails: true,
					saveOnlyUniqueItems: true,
				})
				.query({ waitForFinish: 0, maxTotalChargeUsd: usd(maxTotalChargeUsd) })
				.reply(201, startedRun);

			const workflow = withNode(
				searchJobsWorkflow,
				{
					maxJobs: 500,
					country: 'gb',
					options: {
						startUrls:
							'https://www.indeed.com/cmp/Google/jobs\nhttps://www.indeed.com/jobs?q=nurse&fromage=3',
						companyDetails: true,
					},
				},
				GATEWAY_CREDENTIALS,
			);
			const { executionData } = await executeWorkflow({ credentialsHelper, workflow });

			const [nodeResult] = getRunTaskDataByNodeName(executionData, 'Search jobs');
			expect(nodeResult.executionStatus).toBe('success');
			expect(scope.isDone()).toBe(true);
		});

		it('should search only the start URLs when no keywords are given', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 20); // 20 jobs x 1 start URL
			scope
				.post(
					SEARCH_JOBS_RUNS,
					(body) => body.position === '' && body.startUrls.length === 1 && !('location' in body),
				)
				.query({ waitForFinish: 0, maxTotalChargeUsd: usd(20 * 0.005) })
				.reply(201, startedRun);

			await executeWorkflow({
				credentialsHelper,
				workflow: withNode(
					searchJobsWorkflow,
					{
						position: '',
						location: '',
						options: { startUrls: ['https://www.indeed.com/viewjob?jk=abc123'] },
					},
					GATEWAY_CREDENTIALS,
				),
			});

			expect(scope.isDone()).toBe(true);
		});

		it('should not treat an OAuth2 node as gateway-managed', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 500);
			scope
				.post(SEARCH_JOBS_RUNS, (body) => body.maxItemsPerSearch === 500)
				.query({ waitForFinish: 0 })
				.reply(201, startedRun);

			await executeWorkflow({
				credentialsHelper,
				workflow: withNode(
					searchJobsWorkflow,
					{ authentication: 'apifyOAuth2Api', maxJobs: 500 },
					GATEWAY_CREDENTIALS,
				),
			});

			expect(scope.isDone()).toBe(true);
		});

		it('should throw when the run does not succeed', async () => {
			const scope = nock(API);
			const startedRun = fixtures.runActorResult();
			scope
				.post(SEARCH_JOBS_RUNS)
				.query(true)
				.reply(201, startedRun)
				.get(`/v2/actor-runs/${startedRun.data.id}`)
				.reply(200, fixtures.getLastRunResult({ status: 'FAILED' }));

			await expect(
				executeWorkflow({ credentialsHelper, workflow: searchJobsWorkflow }),
			).rejects.toThrow(/Run .* did not finish with status SUCCEEDED. Run status: FAILED/);
			expect(scope.isDone()).toBe(true);
		});

		it('should ask for keywords or a start URL before starting a run', async () => {
			const scope = nock(API);

			await expect(
				executeWorkflow({
					credentialsHelper,
					workflow: withNode(searchJobsWorkflow, {
						position: '  ',
						options: { startUrls: ' \n ' },
					}),
				}),
			).rejects.toThrow('Enter a job title or keywords, or at least one start URL');
			expect(scope.isDone()).toBe(true);
		});
	});
});
