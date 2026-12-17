import nock from 'nock';
import { Apify } from '../Apify.node';
import { executeWorkflow } from './utils/executeWorkflow';
import { CredentialsHelper } from './utils/credentialHelper';
import { getRunTaskDataByNodeName, getTaskArrayData } from './utils/getNodeResultData';
import * as fixtures from './utils/fixtures';
import getHashtagVideosWorkflow from './workflows/tiktok/get-hashtag-videos.workflow.json';
import getProfileVideosWorkflow from './workflows/tiktok/get-profile-videos.workflow.json';

const API = 'https://api.apify.com';
const HASHTAG_RUNS = '/v2/acts/clockworks~tiktok-hashtag-scraper/runs';
const PROFILE_RUNS = '/v2/acts/clockworks~tiktok-profile-scraper/runs';
// The node rounds the cap to a millionth of a dollar, dropping float noise.
const usd = (amount: number) => Number(amount.toFixed(6));
// Transcripts are estimated at the 10 minutes per video the spec assumes.
const TRANSCRIPT_USD = 0.041 * 10;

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
			{ id: '1', text: 'First video' },
			{ id: '2', text: 'Second video' },
		]);
	return startedRun;
};

const HASHTAG_FIXED_INPUT = {
	shouldDownloadVideos: false,
	shouldDownloadCovers: false,
	shouldDownloadSlideshowImages: false,
};

const PROFILE_FIXED_INPUT = {
	profileScrapeSections: ['videos'],
	maxFollowersPerProfile: 0,
	maxFollowingPerProfile: 0,
	commentsPerPost: 0,
	topLevelCommentsPerPost: 0,
	maxRepliesPerComment: 0,
	shouldDownloadVideos: false,
	shouldDownloadCovers: false,
	shouldDownloadSlideshowImages: false,
	shouldDownloadAvatars: false,
};

describe('TikTok use-case operations', () => {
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
		const tiktokProperties = properties.filter((property) =>
			property.displayOptions?.show?.resource?.includes('TikTok'),
		);

		it('should list TikTok in the Resource select on every node version', () => {
			const resourceSelect = properties.find((property) => property.name === 'resource');
			expect(resourceSelect?.displayOptions).toBeUndefined();
			expect(resourceSelect?.options).toEqual(
				expect.arrayContaining([expect.objectContaining({ value: 'TikTok' })]),
			);
			tiktokProperties.forEach((property) =>
				expect(property.displayOptions?.show?.['@version']).toBeUndefined(),
			);
		});

		it('should keep the operation values n8n allowlists for Gateway credits', () => {
			const operationSelect = tiktokProperties.find((property) => property.name === 'operation');
			expect(operationSelect?.options?.map((option: any) => option.value)).toEqual([
				'Get hashtag videos',
				'Get profile videos',
			]);
		});

		it('should not expose maxTotalChargeUsd, since gateway mode sets the cap itself', () => {
			expect(tiktokProperties.filter((property) => property.name === 'maxTotalChargeUsd')).toEqual(
				[],
			);
		});

		it('should not use resource locators or option loaders, which need the Apify API', () => {
			tiktokProperties.forEach((property) => {
				expect(property.type).not.toBe('resourceLocator');
				expect(property.typeOptions?.loadOptionsMethod).toBeUndefined();
			});
		});
	});

	describe('Get hashtag videos', () => {
		it('should send the Actor input without a charge cap and read the videos it asked for', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 40); // 20 videos x 2 hashtags
			scope
				.post(HASHTAG_RUNS, {
					hashtags: ['travel', '#food'],
					resultsPerPage: 20,
					downloadSubtitlesOptions: 'NEVER_DOWNLOAD_SUBTITLES',
					...HASHTAG_FIXED_INPUT,
				})
				.query({ waitForFinish: 0 })
				.reply(201, startedRun);

			const { executionData } = await executeWorkflow({
				credentialsHelper,
				workflow: getHashtagVideosWorkflow,
			});

			const [nodeResult] = getRunTaskDataByNodeName(executionData, 'Get hashtag videos');
			expect(nodeResult.executionStatus).toBe('success');
			expect(getTaskArrayData(nodeResult)).toEqual([
				{ json: { id: '1', text: 'First video' }, pairedItem: { item: 0 } },
				{ json: { id: '2', text: 'Second video' }, pairedItem: { item: 0 } },
			]);
			expect(scope.isDone()).toBe(true);
		});

		it('should send counts above the hard max as they are outside gateway mode', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 1000);
			scope
				.post(HASHTAG_RUNS, (body) => body.resultsPerPage === 500)
				.query({ waitForFinish: 0 })
				.reply(201, startedRun);

			await executeWorkflow({
				credentialsHelper,
				workflow: withNode(getHashtagVideosWorkflow, { maxVideos: 500 }),
			});

			expect(scope.isDone()).toBe(true);
		});

		it('should clamp the count and cap the charge including transcripts in gateway mode', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 400); // 200 videos x 2 hashtags
			const maxTotalChargeUsd = 400 * (0.002 + TRANSCRIPT_USD);
			scope
				.post(HASHTAG_RUNS, {
					hashtags: ['travel', '#food'],
					resultsPerPage: 200,
					downloadSubtitlesOptions: 'DOWNLOAD_AND_TRANSCRIBE_VIDEOS_WITHOUT_SUBTITLES',
					...HASHTAG_FIXED_INPUT,
				})
				.query({ waitForFinish: 0, maxTotalChargeUsd: usd(maxTotalChargeUsd) })
				.reply(201, startedRun);

			const { executionData } = await executeWorkflow({
				credentialsHelper,
				workflow: withNode(
					getHashtagVideosWorkflow,
					{
						maxVideos: 500,
						subtitles: 'DOWNLOAD_AND_TRANSCRIBE_VIDEOS_WITHOUT_SUBTITLES',
					},
					GATEWAY_CREDENTIALS,
				),
			});

			const [nodeResult] = getRunTaskDataByNodeName(executionData, 'Get hashtag videos');
			expect(nodeResult.executionStatus).toBe('success');
			expect(scope.isDone()).toBe(true);
		});

		it('should cap only the video price when subtitles are free', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 40);
			scope
				.post(HASHTAG_RUNS, (body) => body.downloadSubtitlesOptions === 'DOWNLOAD_SUBTITLES')
				.query({ waitForFinish: 0, maxTotalChargeUsd: usd(40 * 0.002) })
				.reply(201, startedRun);

			await executeWorkflow({
				credentialsHelper,
				workflow: withNode(
					getHashtagVideosWorkflow,
					{ subtitles: 'DOWNLOAD_SUBTITLES' },
					GATEWAY_CREDENTIALS,
				),
			});

			expect(scope.isDone()).toBe(true);
		});

		it('should ask for a hashtag before starting a run', async () => {
			const scope = nock(API);

			await expect(
				executeWorkflow({
					credentialsHelper,
					workflow: withNode(getHashtagVideosWorkflow, { hashtags: ' \n ' }),
				}),
			).rejects.toThrow('Enter at least one hashtag');
			expect(scope.isDone()).toBe(true);
		});
	});

	describe('Get profile videos', () => {
		it('should send the Actor input without a charge cap and read the videos it asked for', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 40); // 20 videos x 2 profiles
			scope
				.post(PROFILE_RUNS, {
					profiles: ['apifylife', 'tiktok'],
					resultsPerPage: 20,
					profileSorting: 'latest',
					excludePinnedPosts: false,
					downloadSubtitlesOptions: 'NEVER_DOWNLOAD_SUBTITLES',
					...PROFILE_FIXED_INPUT,
				})
				.query({ waitForFinish: 0 })
				.reply(201, startedRun);

			const { executionData } = await executeWorkflow({
				credentialsHelper,
				workflow: getProfileVideosWorkflow,
			});

			const [nodeResult] = getRunTaskDataByNodeName(executionData, 'Get profile videos');
			expect(nodeResult.executionStatus).toBe('success');
			expect(getTaskArrayData(nodeResult)).toHaveLength(2);
			expect(scope.isDone()).toBe(true);
		});

		it('should send counts above the hard max as they are outside gateway mode', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 1000);
			scope
				.post(PROFILE_RUNS, (body) => body.resultsPerPage === 500)
				.query({ waitForFinish: 0 })
				.reply(201, startedRun);

			await executeWorkflow({
				credentialsHelper,
				workflow: withNode(getProfileVideosWorkflow, { maxVideos: 500 }),
			});

			expect(scope.isDone()).toBe(true);
		});

		it('should clamp the count and cap the charge with dates and transcripts in gateway mode', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 400); // 200 videos x 2 profiles
			const maxTotalChargeUsd = 400 * (0.002 + 0.001 + TRANSCRIPT_USD);
			scope
				.post(PROFILE_RUNS, {
					profiles: ['apifylife', 'tiktok'],
					resultsPerPage: 200,
					profileSorting: 'oldest',
					excludePinnedPosts: true,
					oldestPostDateUnified: '2024-01-01',
					newestPostDate: '2024-12-31',
					downloadSubtitlesOptions: 'DOWNLOAD_AND_TRANSCRIBE_VIDEOS_WITHOUT_SUBTITLES',
					...PROFILE_FIXED_INPUT,
				})
				.query({ waitForFinish: 0, maxTotalChargeUsd: usd(maxTotalChargeUsd) })
				.reply(201, startedRun);

			const { executionData } = await executeWorkflow({
				credentialsHelper,
				workflow: withNode(
					getProfileVideosWorkflow,
					{
						maxVideos: 500,
						subtitles: 'DOWNLOAD_AND_TRANSCRIBE_VIDEOS_WITHOUT_SUBTITLES',
						options: {
							sorting: 'oldest',
							excludePinnedPosts: true,
							publishedAfter: '2024-01-01',
							publishedBefore: '2024-12-31',
						},
					},
					GATEWAY_CREDENTIALS,
				),
			});

			const [nodeResult] = getRunTaskDataByNodeName(executionData, 'Get profile videos');
			expect(nodeResult.executionStatus).toBe('success');
			expect(scope.isDone()).toBe(true);
		});

		it('should charge the date filter when only one date is set', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 40);
			scope
				.post(
					PROFILE_RUNS,
					(body) => body.oldestPostDateUnified === '2024-01-01' && !body.newestPostDate,
				)
				.query({ waitForFinish: 0, maxTotalChargeUsd: usd(40 * 0.003) })
				.reply(201, startedRun);

			await executeWorkflow({
				credentialsHelper,
				workflow: withNode(
					getProfileVideosWorkflow,
					{ options: { publishedAfter: '2024-01-01T00:00:00.000Z' } },
					GATEWAY_CREDENTIALS,
				),
			});

			expect(scope.isDone()).toBe(true);
		});

		it('should cap only the video price when no filters or transcripts are on', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 40);
			scope
				.post(PROFILE_RUNS)
				.query({ waitForFinish: 0, maxTotalChargeUsd: usd(40 * 0.002) })
				.reply(201, startedRun);

			await executeWorkflow({
				credentialsHelper,
				workflow: withNode(getProfileVideosWorkflow, {}, GATEWAY_CREDENTIALS),
			});

			expect(scope.isDone()).toBe(true);
		});

		it('should ask for a profile before starting a run', async () => {
			const scope = nock(API);

			await expect(
				executeWorkflow({
					credentialsHelper,
					workflow: withNode(getProfileVideosWorkflow, { profiles: ' \n ' }),
				}),
			).rejects.toThrow('Enter at least one profile');
			expect(scope.isDone()).toBe(true);
		});
	});
});
