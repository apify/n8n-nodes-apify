import nock from 'nock';
import { Apify } from '../Apify.node';
import { executeWorkflow } from './utils/executeWorkflow';
import { CredentialsHelper } from './utils/credentialHelper';
import { getRunTaskDataByNodeName, getTaskArrayData } from './utils/getNodeResultData';
import * as fixtures from './utils/fixtures';
import searchPlacesWorkflow from './workflows/google-maps/search-places.workflow.json';
import getPlaceReviewsWorkflow from './workflows/google-maps/get-place-reviews.workflow.json';

const API = 'https://api.apify.com';
const SEARCH_PLACES_RUNS = '/v2/acts/compass~crawler-google-places/runs';
const PLACE_REVIEWS_RUNS = '/v2/acts/compass~google-maps-reviews-scraper/runs';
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
		.reply(200, [{ title: 'Café Louvre' }, { title: 'Café Slavia' }]);
	return startedRun;
};

const SEARCH_PLACES_FIXED_INPUT = {
	scrapePlaceDetailPage: false,
	scrapeContacts: false,
	maximumLeadsEnrichmentRecords: 0,
	maxImages: 0,
	enableCompetitorAnalysis: false,
	scrapeTableReservationProvider: false,
	scrapeOrderOnline: false,
	includeWebResults: false,
	scrapeDirectories: false,
	maxQuestions: 0,
	scrapeSocialMediaProfiles: {
		facebooks: false,
		instagrams: false,
		youtubes: false,
		tiktoks: false,
		twitters: false,
	},
	verifyLeadsEnrichmentEmails: false,
};

describe('Google Maps use-case operations', () => {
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
		const googleMapsProperties = properties.filter((property) =>
			property.displayOptions?.show?.resource?.includes('Google Maps'),
		);

		it('should list Google Maps in the Resource select on every node version', () => {
			const resourceSelect = properties.find((property) => property.name === 'resource');
			expect(resourceSelect?.displayOptions).toBeUndefined();
			expect(resourceSelect?.options).toEqual(
				expect.arrayContaining([expect.objectContaining({ value: 'Google Maps' })]),
			);
			googleMapsProperties.forEach((property) =>
				expect(property.displayOptions?.show?.['@version']).toBeUndefined(),
			);
		});

		it('should keep the operation values n8n allowlists for Gateway credits', () => {
			const operationSelect = googleMapsProperties.find(
				(property) => property.name === 'operation',
			);
			expect(operationSelect?.options?.map((option: any) => option.value)).toEqual([
				'Search places',
				'Get place reviews',
			]);
		});

		it('should not expose maxTotalChargeUsd, since gateway mode sets the cap itself', () => {
			expect(
				googleMapsProperties.filter((property) => property.name === 'maxTotalChargeUsd'),
			).toEqual([]);
		});

		it('should not use resource locators or option loaders, which need the Apify API', () => {
			googleMapsProperties.forEach((property) => {
				expect(property.type).not.toBe('resourceLocator');
				expect(property.typeOptions?.loadOptionsMethod).toBeUndefined();
			});
		});
	});

	describe('Search places', () => {
		it('should send the Actor input without a charge cap and read the places it asked for', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 40); // 20 places x 2 search terms
			scope
				.post(SEARCH_PLACES_RUNS, {
					searchStringsArray: ['coffee shop', 'bakery'],
					locationQuery: 'Prague, Czechia',
					maxCrawledPlacesPerSearch: 20,
					maxReviews: 0,
					language: 'en',
					searchMatching: 'all',
					website: 'allPlaces',
					skipClosedPlaces: false,
					...SEARCH_PLACES_FIXED_INPUT,
				})
				.query({ waitForFinish: 0 })
				.reply(201, startedRun);

			const { executionData } = await executeWorkflow({
				credentialsHelper,
				workflow: searchPlacesWorkflow,
			});

			const [nodeResult] = getRunTaskDataByNodeName(executionData, 'Search places');
			expect(nodeResult.executionStatus).toBe('success');
			expect(getTaskArrayData(nodeResult)).toEqual([
				{ json: { title: 'Café Louvre' }, pairedItem: { item: 0 } },
				{ json: { title: 'Café Slavia' }, pairedItem: { item: 0 } },
			]);
			expect(scope.isDone()).toBe(true);
		});

		it('should send counts above the hard max as they are outside gateway mode', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 1000);
			scope
				.post(
					SEARCH_PLACES_RUNS,
					(body) => body.maxCrawledPlacesPerSearch === 500 && body.maxReviews === 50,
				)
				.query({ waitForFinish: 0 })
				.reply(201, startedRun);

			await executeWorkflow({
				credentialsHelper,
				workflow: withNode(searchPlacesWorkflow, { maxPlaces: 500, maxReviewsPerPlace: 50 }),
			});

			expect(scope.isDone()).toBe(true);
		});

		it('should clamp the counts and cap the charge at the estimate in gateway mode', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 400); // 200 places x 2 search terms
			// 400 places x ($0.003 + 5 filters x $0.001 + 20 reviews x $0.0005) + start fee
			const maxTotalChargeUsd = 400 * (0.003 + 0.005 + 0.01) + START_FEE_USD;
			scope
				.post(SEARCH_PLACES_RUNS, {
					searchStringsArray: ['coffee shop', 'bakery'],
					locationQuery: 'Prague, Czechia',
					maxCrawledPlacesPerSearch: 200,
					maxReviews: 20,
					language: 'en',
					categoryFilterWords: ['coffee shop', 'cafe'],
					searchMatching: 'only_exact',
					placeMinimumStars: 'four',
					website: 'withWebsite',
					skipClosedPlaces: true,
					...SEARCH_PLACES_FIXED_INPUT,
				})
				.query({ waitForFinish: 0, maxTotalChargeUsd: usd(maxTotalChargeUsd) })
				.reply(201, startedRun);

			const workflow = withNode(
				searchPlacesWorkflow,
				{
					maxPlaces: 500,
					maxReviewsPerPlace: 50,
					filters: {
						categories: 'Coffee shop\nCafe',
						exactNameMatch: true,
						minimumStars: 'four',
						website: 'withWebsite',
						skipClosedPlaces: true,
					},
				},
				GATEWAY_CREDENTIALS,
			);
			const { executionData } = await executeWorkflow({ credentialsHelper, workflow });

			const [nodeResult] = getRunTaskDataByNodeName(executionData, 'Search places');
			expect(nodeResult.executionStatus).toBe('success');
			expect(scope.isDone()).toBe(true);
		});

		it('should cap only the base place price when no filters or reviews are on', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 40);
			scope
				.post(SEARCH_PLACES_RUNS)
				.query({ waitForFinish: 0, maxTotalChargeUsd: usd(40 * 0.003 + START_FEE_USD) })
				.reply(201, startedRun);

			await executeWorkflow({
				credentialsHelper,
				workflow: withNode(searchPlacesWorkflow, {}, GATEWAY_CREDENTIALS),
			});

			expect(scope.isDone()).toBe(true);
		});

		it('should not treat an OAuth2 node as gateway-managed', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 1000);
			scope
				.post(SEARCH_PLACES_RUNS, (body) => body.maxCrawledPlacesPerSearch === 500)
				.query({ waitForFinish: 0 })
				.reply(201, startedRun);

			await executeWorkflow({
				credentialsHelper,
				workflow: withNode(
					searchPlacesWorkflow,
					{ authentication: 'apifyOAuth2Api', maxPlaces: 500 },
					GATEWAY_CREDENTIALS,
				),
			});

			expect(scope.isDone()).toBe(true);
		});

		it('should throw when the run does not succeed', async () => {
			const scope = nock(API);
			const startedRun = fixtures.runActorResult();
			scope
				.post(SEARCH_PLACES_RUNS)
				.query(true)
				.reply(201, startedRun)
				.get(`/v2/actor-runs/${startedRun.data.id}`)
				.reply(200, fixtures.getLastRunResult({ status: 'FAILED' }));

			await expect(
				executeWorkflow({ credentialsHelper, workflow: searchPlacesWorkflow }),
			).rejects.toThrow(/Run .* did not finish with status SUCCEEDED. Run status: FAILED/);
			expect(scope.isDone()).toBe(true);
		});

		it('should spell the language the way the Actor does, whatever case it is typed in', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 40);
			scope
				.post(SEARCH_PLACES_RUNS, (body) => body.language === 'pt-BR')
				.query({ waitForFinish: 0 })
				.reply(201, startedRun);

			await executeWorkflow({
				credentialsHelper,
				workflow: withNode(searchPlacesWorkflow, { language: ' PT-br ' }),
			});

			expect(scope.isDone()).toBe(true);
		});

		it('should send Hebrew as the Actor\'s legacy "iw"', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 40);
			scope
				.post(SEARCH_PLACES_RUNS, (body) => body.language === 'iw')
				.query({ waitForFinish: 0 })
				.reply(201, startedRun);

			await executeWorkflow({
				credentialsHelper,
				workflow: withNode(searchPlacesWorkflow, { language: 'he' }),
			});

			expect(scope.isDone()).toBe(true);
		});

		it('should reject an unsupported language before starting a run', async () => {
			const scope = nock(API);

			await expect(
				executeWorkflow({
					credentialsHelper,
					workflow: withNode(searchPlacesWorkflow, { language: 'English' }),
				}),
			).rejects.toThrow('Language "English" is not supported');
			expect(scope.isDone()).toBe(true);
		});

		it('should reject a category the Actor does not know before starting a run', async () => {
			const scope = nock(API);

			await expect(
				executeWorkflow({
					credentialsHelper,
					workflow: withNode(searchPlacesWorkflow, {
						filters: { categories: 'cafe\nCoffee place xyz' },
					}),
				}),
			).rejects.toThrow('Place category "coffee place xyz" is not a Google Maps category');
			expect(scope.isDone()).toBe(true);
		});

		it('should show the message Apify sends when it rejects the input', async () => {
			const scope = nock(API);
			scope
				.post(SEARCH_PLACES_RUNS)
				.query(true)
				.reply(400, {
					error: {
						type: 'invalid-input',
						message:
							'Input is not valid: Field input.language must be equal to one of the allowed values',
					},
				});

			await expect(
				executeWorkflow({ credentialsHelper, workflow: searchPlacesWorkflow }),
			).rejects.toThrow(
				'Input is not valid: Field input.language must be equal to one of the allowed values',
			);
			expect(scope.isDone()).toBe(true);
		});

		it('should cut a very long Apify message, such as one listing every allowed value', async () => {
			const scope = nock(API);
			scope
				.post(SEARCH_PLACES_RUNS)
				.query(true)
				.reply(400, {
					error: {
						type: 'invalid-input',
						message: `Input is not valid: ${'"abbey", '.repeat(2000)}`,
					},
				});

			const error = await executeWorkflow({
				credentialsHelper,
				workflow: searchPlacesWorkflow,
			}).catch((e) => e);
			expect(error.message).toMatch(/^Input is not valid: "abbey"/);
			expect(error.message.length).toBeLessThanOrEqual(500);
			expect(scope.isDone()).toBe(true);
		});

		it('should keep the approval message when the Actor needs approval', async () => {
			const scope = nock(API);
			scope
				.post(SEARCH_PLACES_RUNS)
				.query(true)
				.reply(403, {
					error: {
						type: 'full-permission-actor-not-approved',
						message: 'This Actor needs full permissions',
					},
				});

			await expect(
				executeWorkflow({ credentialsHelper, workflow: searchPlacesWorkflow }),
			).rejects.toThrow(/This Actor needs full permissions/);
			expect(scope.isDone()).toBe(true);
		});

		it('should ask for a search term before starting a run', async () => {
			const scope = nock(API);

			await expect(
				executeWorkflow({
					credentialsHelper,
					workflow: withNode(searchPlacesWorkflow, { searchTerms: ' \n ' }),
				}),
			).rejects.toThrow('Enter at least one search term');
			expect(scope.isDone()).toBe(true);
		});
	});

	describe('Get place reviews', () => {
		const PLACE_INPUT = {
			startUrls: [
				{ url: 'https://www.google.com/maps/place/?q=place_id:ChIJreV9aqYWdkgROM_boL6YbwA' },
			],
			placeIds: ['ChIJN1t_tDeuEmsRUsoyG83frY4', 'ChIJj61dQgK6j4AR4GeTYWZsKWw'],
		};

		it('should read reviews per place x places, without a charge cap', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 60); // 20 reviews x 3 places
			scope
				.post(PLACE_REVIEWS_RUNS, {
					...PLACE_INPUT,
					maxReviews: 20,
					language: 'en',
					personalData: false,
				})
				.query({ waitForFinish: 0 })
				.reply(201, startedRun);

			const { executionData } = await executeWorkflow({
				credentialsHelper,
				workflow: getPlaceReviewsWorkflow,
			});

			const [nodeResult] = getRunTaskDataByNodeName(executionData, 'Get place reviews');
			expect(nodeResult.executionStatus).toBe('success');
			expect(getTaskArrayData(nodeResult)).toHaveLength(2);
			expect(scope.isDone()).toBe(true);
		});

		it('should clamp reviews per place and cap the charge for all places in gateway mode', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 600); // 200 reviews x 3 places
			scope
				.post(PLACE_REVIEWS_RUNS, {
					...PLACE_INPUT,
					maxReviews: 200,
					language: 'de',
					personalData: true,
					reviewsSort: 'lowestRanking',
					reviewsStartDate: '2024-01-01',
					reviewsOrigin: 'google',
				})
				.query({ waitForFinish: 0, maxTotalChargeUsd: usd(600 * 0.00045 + START_FEE_USD) })
				.reply(201, startedRun);

			const workflow = withNode(
				getPlaceReviewsWorkflow,
				{
					maxReviews: 500,
					language: 'de',
					personalData: true,
					options: { sort: 'lowestRanking', newerThan: '2024-01-01', origin: 'google' },
				},
				GATEWAY_CREDENTIALS,
			);
			const { executionData } = await executeWorkflow({ credentialsHelper, workflow });

			const [nodeResult] = getRunTaskDataByNodeName(executionData, 'Get place reviews');
			expect(nodeResult.executionStatus).toBe('success');
			expect(scope.isDone()).toBe(true);
		});

		it('should accept place IDs as an array, as AI Agent tool calls may send them', async () => {
			const scope = nock(API);
			const startedRun = mockRun(scope, 20);
			scope
				.post(
					PLACE_REVIEWS_RUNS,
					(body) => !body.startUrls && body.placeIds.join() === 'ChIJN1t_tDeuEmsRUsoyG83frY4',
				)
				.query({ waitForFinish: 0 })
				.reply(201, startedRun);

			await executeWorkflow({
				credentialsHelper,
				workflow: withNode(getPlaceReviewsWorkflow, {
					placeUrls: '',
					placeIds: ['ChIJN1t_tDeuEmsRUsoyG83frY4'],
				}),
			});

			expect(scope.isDone()).toBe(true);
		});

		it('should reject an unsupported language before starting a run', async () => {
			const scope = nock(API);

			await expect(
				executeWorkflow({
					credentialsHelper,
					workflow: withNode(getPlaceReviewsWorkflow, { language: 'Deutsch' }),
				}),
			).rejects.toThrow('Language "Deutsch" is not supported');
			expect(scope.isDone()).toBe(true);
		});

		it('should ask for a place before starting a run', async () => {
			const scope = nock(API);

			await expect(
				executeWorkflow({
					credentialsHelper,
					workflow: withNode(getPlaceReviewsWorkflow, { placeUrls: '', placeIds: '' }),
				}),
			).rejects.toThrow('Enter at least one place URL or place ID');
			expect(scope.isDone()).toBe(true);
		});
	});
});
