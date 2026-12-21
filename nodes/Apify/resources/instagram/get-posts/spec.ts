import { ApplicationError, IDataObject } from 'n8n-workflow';
import { toStringList, UseCaseLimit, UseCaseSpec } from '../../useCases';

// Bronze-tier prices of apify~instagram-post-scraper, in USD.
const PRICES_USD = {
	post: 0.0015,
	// Charged per post when detailed data is on.
	postDetails: 0.0008,
};

// `basicData` is the Actor's documented value. The page never names the detailed one, so
// `detailedData` is unverified: check it against the input schema before release.
const BASIC_DATA = 'basicData';
const DETAILED_DATA = 'detailedData';

interface PostOptions {
	newerThan?: string;
	skipPinnedPosts?: boolean;
	detailedData?: boolean;
}

export const POSTS_PER_PROFILE: UseCaseLimit = {
	parameter: 'maxPosts',
	default: 20, // provisional
	min: 1,
	hardMax: 200, // provisional
};

/** `resultsLimit` applies to each profile, so this is an upper bound (post URLs give one post). */
function countPosts(input: IDataObject): number {
	return (input.username as string[]).length * (input.resultsLimit as number);
}

export const spec: UseCaseSpec = {
	actorId: 'apify~instagram-post-scraper',
	maxResults: POSTS_PER_PROFILE,
	parameters: ['usernames', 'options'],
	eventPricesUsd: PRICES_USD,

	buildInput(params) {
		const username = toStringList(params.usernames);
		if (username.length === 0) {
			throw new ApplicationError('Enter at least one username, profile URL or post URL');
		}
		const options = (params.options ?? {}) as PostOptions;
		const newerThan = String(options.newerThan ?? '').trim();

		return {
			username,
			// Always sent: the Actor reads an empty value as no limit.
			resultsLimit: params.maxPosts,
			...(newerThan && { onlyPostsNewerThan: newerThan }),
			skipPinnedPosts: options.skipPinnedPosts === true,
			// Always sent: the Actor defaults to detailed data and charges every post for it.
			dataDetailLevel: options.detailedData === true ? DETAILED_DATA : BASIC_DATA,
			// Keep the Actor's separately priced add-on off.
			includeMusicData: false,
		};
	},

	getMaxItems: countPosts,

	estimateMaxChargeUsd(input) {
		const perPost =
			PRICES_USD.post + (input.dataDetailLevel === DETAILED_DATA ? PRICES_USD.postDetails : 0);
		return countPosts(input) * perPost;
	},
};
