import { ApplicationError, IDataObject } from 'n8n-workflow';
import { toStringList, UseCaseLimit, UseCaseSpec } from '../../useCases';

// Bronze-tier prices of apify~facebook-posts-scraper, in USD.
const PRICES_USD = {
	// Flat per run, not per GB of memory.
	actorStart: 0.001,
	post: 0.004,
	// Charged per post when either date filter is used.
	dateFilterPerPost: 0.001,
};

interface PostOptions {
	newerThan?: string;
	olderThan?: string;
	includeTranscript?: boolean;
}

/** `resultsLimit` applies to each page. */
function countPosts(input: IDataObject): number {
	return (input.resultsLimit as number) * (input.startUrls as IDataObject[]).length;
}

export const POSTS_PER_PAGE: UseCaseLimit = {
	parameter: 'maxPosts',
	default: 20, // provisional
	min: 1,
	hardMax: 100, // provisional
};

export const spec: UseCaseSpec = {
	actorId: 'apify~facebook-posts-scraper',
	maxResults: POSTS_PER_PAGE,
	parameters: ['pageUrls', 'options'],
	eventPricesUsd: PRICES_USD,

	buildInput(params) {
		const pageUrls = toStringList(params.pageUrls);
		if (pageUrls.length === 0) {
			throw new ApplicationError('Enter at least one Facebook page URL');
		}
		const options = (params.options ?? {}) as PostOptions;
		const newerThan = String(options.newerThan ?? '').trim();
		const olderThan = String(options.olderThan ?? '').trim();

		return {
			startUrls: pageUrls.map((url) => ({ url })),
			// Always sent: the Actor reads an empty value as "as many as possible".
			resultsLimit: params.maxPosts,
			...(newerThan && { onlyPostsNewerThan: newerThan }),
			...(olderThan && { onlyPostsOlderThan: olderThan }),
			// Open question: no priced event is listed for transcripts, so this assumes the
			// post price covers them. Confirm before release.
			captionText: options.includeTranscript === true,
		};
	},

	getMaxItems: countPosts,

	estimateMaxChargeUsd(input) {
		const dateFiltered = Boolean(input.onlyPostsNewerThan || input.onlyPostsOlderThan);
		const perPost = PRICES_USD.post + (dateFiltered ? PRICES_USD.dateFilterPerPost : 0);
		return countPosts(input) * perPost + PRICES_USD.actorStart;
	},
};
