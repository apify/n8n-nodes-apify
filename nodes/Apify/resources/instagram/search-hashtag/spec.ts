import { ApplicationError } from 'n8n-workflow';
import { toStringList, UseCaseLimit, UseCaseSpec } from '../../useCases';

// Bronze-tier prices of apify~instagram-hashtag-scraper, in USD.
const PRICES_USD = {
	// Per post or reel. The Actor has no start fee and no add-ons.
	result: 0.0023,
};

// The Actor's input schema page lists only `posts` and `reels` for `resultsType`; stories are
// not mentioned there, so they are not offered.
export const CONTENT_TYPES = ['posts', 'reels'];

export const RESULTS_PER_HASHTAG: UseCaseLimit = {
	parameter: 'maxResults',
	default: 20, // provisional
	min: 1,
	hardMax: 200, // provisional
};

/** `resultsLimit` applies to each hashtag or keyword. */
function countResults(input: { hashtags?: unknown; resultsLimit?: unknown }): number {
	return (input.hashtags as string[]).length * (input.resultsLimit as number);
}

export const spec: UseCaseSpec = {
	actorId: 'apify~instagram-hashtag-scraper',
	maxResults: RESULTS_PER_HASHTAG,
	parameters: ['hashtags', 'contentType', 'options'],
	eventPricesUsd: PRICES_USD,

	buildInput(params) {
		const hashtags = toStringList(params.hashtags);
		if (hashtags.length === 0) {
			throw new ApplicationError('Enter at least one hashtag or keyword');
		}
		const options = (params.options ?? {}) as { keywordSearch?: boolean };
		const contentType = String(params.contentType ?? 'posts');
		if (!CONTENT_TYPES.includes(contentType)) {
			throw new ApplicationError('Content type must be posts or reels');
		}

		return {
			hashtags,
			keywordSearch: options.keywordSearch === true,
			resultsType: contentType,
			// Always sent: the Actor reads an empty value as no limit.
			resultsLimit: params.maxResults,
		};
	},

	getMaxItems: countResults,

	estimateMaxChargeUsd(input) {
		return countResults(input) * PRICES_USD.result;
	},
};
