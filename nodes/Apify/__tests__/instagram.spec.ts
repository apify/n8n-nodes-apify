import nock from 'nock';
import { Apify } from '../Apify.node';
import { executeWorkflow } from './utils/executeWorkflow';
import { CredentialsHelper } from './utils/credentialHelper';
import { getRunTaskDataByNodeName, getTaskArrayData } from './utils/getNodeResultData';
import * as fixtures from './utils/fixtures';
import getProfilesWorkflow from './workflows/instagram/get-profiles.workflow.json';
import searchHashtagWorkflow from './workflows/instagram/search-hashtag.workflow.json';
import getPostsWorkflow from './workflows/instagram/get-posts.workflow.json';
import getReelsWorkflow from './workflows/instagram/get-reels.workflow.json';
import getCommentsWorkflow from './workflows/instagram/get-comments.workflow.json';

const API = 'https://api.apify.com';
const runsPath = (actor: string) => `/v2/acts/apify~${actor}/runs`;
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
		.reply(200, [{ id: '1' }, { id: '2' }]);
	return startedRun;
};

describe('Instagram use-case operations', () => {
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

	/** Runs `workflow`, expecting a started run; returns the node result. */
	const run = async (workflow: any, name: string) => {
		const { executionData } = await executeWorkflow({ credentialsHelper, workflow });
		const [nodeResult] = getRunTaskDataByNodeName(executionData, name);
		expect(nodeResult.executionStatus).toBe('success');
		return nodeResult;
	};

	describe('description', () => {
		const properties = new Apify().description.properties;
		const instagramProperties = properties.filter((property) =>
			property.displayOptions?.show?.resource?.includes('Instagram'),
		);

		it('should list Instagram in the Resource select on every node version', () => {
			const resourceSelect = properties.find((property) => property.name === 'resource');
			expect(resourceSelect?.options).toEqual(
				expect.arrayContaining([expect.objectContaining({ value: 'Instagram' })]),
			);
			instagramProperties.forEach((property) =>
				expect(property.displayOptions?.show?.['@version']).toBeUndefined(),
			);
		});

		it('should keep the operation values n8n allowlists for Gateway credits', () => {
			const operationSelect = instagramProperties.find((property) => property.name === 'operation');
			expect(operationSelect?.options?.map((option: any) => option.value)).toEqual([
				'Get profiles',
				'Search hashtag',
				'Get posts',
				'Get reels',
				'Get comments',
			]);
		});

		it('should not expose maxTotalChargeUsd, since gateway mode sets the cap itself', () => {
			expect(
				instagramProperties.filter((property) => property.name === 'maxTotalChargeUsd'),
			).toEqual([]);
		});

		it('should not use resource locators or option loaders, which need the Apify API', () => {
			instagramProperties.forEach((property) => {
				expect(property.type).not.toBe('resourceLocator');
				expect(property.typeOptions?.loadOptionsMethod).toBeUndefined();
			});
		});
	});

	describe('Get profiles', () => {
		const PATH = runsPath('instagram-profile-scraper');

		it('should send the Actor input without a charge cap and read one item per username', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 2);
			scope
				.post(PATH, { usernames: ['natgeo', 'nasa'], includeAboutSection: false })
				.query({ waitForFinish: 0 })
				.reply(201, startedRun);

			const nodeResult = await run(getProfilesWorkflow, 'Get profiles');

			expect(getTaskArrayData(nodeResult)).toHaveLength(2);
			expect(scope.isDone()).toBe(true);
		});

		it('should clamp the profile count and cap the charge with account details in gateway mode', async () => {
			const usernames = Array.from({ length: 60 }, (_, n) => `user${n}`);
			const scope = nock(API);
			const startedRun = mockRun(scope, 50);
			scope
				.post(PATH, (body) => body.usernames.length === 50 && body.includeAboutSection === true)
				.query({ waitForFinish: 0, maxTotalChargeUsd: usd(50 * (0.0023 + 0.006)) })
				.reply(201, startedRun);

			await run(
				withNode(
					getProfilesWorkflow,
					{
						usernames: usernames.join('\n'),
						maxProfiles: 500,
						options: { includeAccountDetails: true },
					},
					GATEWAY_CREDENTIALS,
				),
				'Get profiles',
			);

			expect(scope.isDone()).toBe(true);
		});

		it('should ask for a username before starting a run', async () => {
			const scope = nock(API);

			await expect(
				executeWorkflow({
					credentialsHelper,
					workflow: withNode(getProfilesWorkflow, { usernames: ' \n ' }),
				}),
			).rejects.toThrow('Enter at least one Instagram username');
			expect(scope.isDone()).toBe(true);
		});
	});

	describe('Search hashtag', () => {
		const PATH = runsPath('instagram-hashtag-scraper');

		it('should send the Actor input without a charge cap and read results per hashtag x hashtags', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 40); // 20 results x 2 hashtags
			scope
				.post(PATH, {
					hashtags: ['travel', 'food'],
					keywordSearch: false,
					resultsType: 'posts',
					resultsLimit: 20,
				})
				.query({ waitForFinish: 0 })
				.reply(201, startedRun);

			await run(searchHashtagWorkflow, 'Search hashtag');

			expect(scope.isDone()).toBe(true);
		});

		it('should clamp the count and cap the charge in gateway mode', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 400); // 200 results x 2 hashtags
			scope
				.post(
					PATH,
					(body) =>
						body.resultsLimit === 200 &&
						body.resultsType === 'reels' &&
						body.keywordSearch === true,
				)
				.query({ waitForFinish: 0, maxTotalChargeUsd: usd(400 * 0.0023) })
				.reply(201, startedRun);

			await run(
				withNode(
					searchHashtagWorkflow,
					{ maxResults: 500, contentType: 'reels', options: { keywordSearch: true } },
					GATEWAY_CREDENTIALS,
				),
				'Search hashtag',
			);

			expect(scope.isDone()).toBe(true);
		});

		it('should ask for a hashtag before starting a run', async () => {
			const scope = nock(API);

			await expect(
				executeWorkflow({
					credentialsHelper,
					workflow: withNode(searchHashtagWorkflow, { hashtags: '' }),
				}),
			).rejects.toThrow('Enter at least one hashtag or keyword');
			expect(scope.isDone()).toBe(true);
		});

		it('should reject a content type the Actor does not know before starting a run', async () => {
			const scope = nock(API);

			await expect(
				executeWorkflow({
					credentialsHelper,
					workflow: withNode(searchHashtagWorkflow, { contentType: 'stories' }),
				}),
			).rejects.toThrow('Content type must be posts or reels');
			expect(scope.isDone()).toBe(true);
		});
	});

	describe('Get posts', () => {
		const PATH = runsPath('instagram-post-scraper');

		it('should send basic data explicitly and no charge cap in regular mode', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 40); // 20 posts x 2 profiles
			scope
				.post(PATH, {
					username: ['natgeo', 'nasa'],
					resultsLimit: 20,
					skipPinnedPosts: false,
					dataDetailLevel: 'basicData',
					includeMusicData: false,
				})
				.query({ waitForFinish: 0 })
				.reply(201, startedRun);

			await run(getPostsWorkflow, 'Get posts');

			expect(scope.isDone()).toBe(true);
		});

		it('should clamp the count and cap the charge including post details in gateway mode', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 400); // 200 posts x 2 profiles
			scope
				.post(PATH, {
					username: ['natgeo', 'nasa'],
					resultsLimit: 200,
					onlyPostsNewerThan: '2 weeks',
					skipPinnedPosts: true,
					dataDetailLevel: 'detailedData',
					includeMusicData: false,
				})
				.query({ waitForFinish: 0, maxTotalChargeUsd: usd(400 * (0.0015 + 0.0008)) })
				.reply(201, startedRun);

			await run(
				withNode(
					getPostsWorkflow,
					{
						maxPosts: 500,
						options: { newerThan: '2 weeks', skipPinnedPosts: true, detailedData: true },
					},
					GATEWAY_CREDENTIALS,
				),
				'Get posts',
			);

			expect(scope.isDone()).toBe(true);
		});

		it('should ask for a username or URL before starting a run', async () => {
			const scope = nock(API);

			await expect(
				executeWorkflow({
					credentialsHelper,
					workflow: withNode(getPostsWorkflow, { usernames: '' }),
				}),
			).rejects.toThrow('Enter at least one username, profile URL or post URL');
			expect(scope.isDone()).toBe(true);
		});
	});

	describe('Get reels', () => {
		const PATH = runsPath('instagram-reel-scraper');
		const FIXED_INPUT = {
			includeSharesCount: false,
			includeDownloadedVideo: false,
			skipTrialReels: false,
		};

		it('should send the Actor input without a charge cap in regular mode', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 40); // 20 reels x 2 profiles
			scope
				.post(PATH, {
					username: ['natgeo', 'nasa'],
					resultsLimit: 20,
					skipPinnedPosts: false,
					includeTranscript: false,
					...FIXED_INPUT,
				})
				.query({ waitForFinish: 0 })
				.reply(201, startedRun);

			await run(getReelsWorkflow, 'Get reels');

			expect(scope.isDone()).toBe(true);
		});

		it('should clamp the count and cap the charge with start fee and transcripts in gateway mode', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 200); // 100 reels x 2 profiles
			// 200 reels x ($0.0023 + 3 assumed minutes x $0.041) + $0.001 start fee
			const maxTotalChargeUsd = 200 * (0.0023 + 3 * 0.041) + 0.001;
			scope
				.post(PATH, {
					username: ['natgeo', 'nasa'],
					resultsLimit: 100,
					onlyPostsNewerThan: '2025-01-31',
					skipPinnedPosts: true,
					includeTranscript: true,
					...FIXED_INPUT,
				})
				.query({ waitForFinish: 0, maxTotalChargeUsd: usd(maxTotalChargeUsd) })
				.reply(201, startedRun);

			await run(
				withNode(
					getReelsWorkflow,
					{
						maxReels: 500,
						options: {
							newerThan: '2025-01-31',
							skipPinnedReels: true,
							includeTranscript: true,
						},
					},
					GATEWAY_CREDENTIALS,
				),
				'Get reels',
			);

			expect(scope.isDone()).toBe(true);
		});

		it('should cap only the reels and the start fee when transcripts are off', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 40);
			scope
				.post(PATH)
				.query({ waitForFinish: 0, maxTotalChargeUsd: usd(40 * 0.0023 + 0.001) })
				.reply(201, startedRun);

			await run(withNode(getReelsWorkflow, {}, GATEWAY_CREDENTIALS), 'Get reels');

			expect(scope.isDone()).toBe(true);
		});

		it('should ask for a username or URL before starting a run', async () => {
			const scope = nock(API);

			await expect(
				executeWorkflow({
					credentialsHelper,
					workflow: withNode(getReelsWorkflow, { usernames: '' }),
				}),
			).rejects.toThrow('Enter at least one username, profile URL, reel URL or audio URL');
			expect(scope.isDone()).toBe(true);
		});
	});

	describe('Get comments', () => {
		const PATH = runsPath('instagram-comment-scraper');

		it('should send the Actor input without a charge cap in regular mode', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 40); // 20 comments x 2 URLs
			scope
				.post(PATH, {
					directUrls: ['https://www.instagram.com/p/A1/', 'https://www.instagram.com/p/B2/'],
					resultsLimit: 20,
					includeNestedComments: false,
				})
				.query({ waitForFinish: 0 })
				.reply(201, startedRun);

			await run(getCommentsWorkflow, 'Get comments');

			expect(scope.isDone()).toBe(true);
		});

		it('should clamp the count and cap the charge allowing for replies in gateway mode', async () => {
			const scope = nock(API);
			// 200 comments x 2 URLs, times 3 with replies on
			const startedRun = mockRun(scope, 1200);
			scope
				.post(PATH, (body) => body.resultsLimit === 200 && body.includeNestedComments === true)
				.query({ waitForFinish: 0, maxTotalChargeUsd: usd(1200 * 0.0023) })
				.reply(201, startedRun);

			await run(
				withNode(
					getCommentsWorkflow,
					{ maxComments: 500, options: { includeReplies: true } },
					GATEWAY_CREDENTIALS,
				),
				'Get comments',
			);

			expect(scope.isDone()).toBe(true);
		});

		it('should ask for a URL before starting a run', async () => {
			const scope = nock(API);

			await expect(
				executeWorkflow({
					credentialsHelper,
					workflow: withNode(getCommentsWorkflow, { postUrls: '' }),
				}),
			).rejects.toThrow('Enter at least one post or reel URL');
			expect(scope.isDone()).toBe(true);
		});
	});
});
