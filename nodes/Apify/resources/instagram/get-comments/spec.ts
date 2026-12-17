import { ApplicationError, IDataObject } from 'n8n-workflow';
import { toStringList, UseCaseLimit, UseCaseSpec } from '../../useCases';

// Bronze-tier prices of apify~instagram-comment-scraper, in USD.
const PRICES_USD = {
	// Per comment or reply. The Actor has no start fee.
	comment: 0.0023,
};

// With replies on, each reply counts as a result on top of `resultsLimit`. Replies per post are
// unbounded, so the estimate allows this many times the limit.
const REPLIES_RESULT_MULTIPLIER = 3; // provisional

export const COMMENTS_PER_POST: UseCaseLimit = {
	parameter: 'maxComments',
	default: 20, // provisional
	min: 1,
	hardMax: 200, // provisional
};

/** `resultsLimit` applies to each URL; replies can add to it. */
function countComments(input: IDataObject): number {
	const perUrl =
		(input.resultsLimit as number) * (input.includeNestedComments ? REPLIES_RESULT_MULTIPLIER : 1);
	return (input.directUrls as string[]).length * perUrl;
}

export const spec: UseCaseSpec = {
	actorId: 'apify~instagram-comment-scraper',
	maxResults: COMMENTS_PER_POST,
	parameters: ['postUrls', 'options'],
	eventPricesUsd: PRICES_USD,

	buildInput(params) {
		// The input schema says "array" without naming the item shape: plain URL strings assumed.
		const directUrls = toStringList(params.postUrls);
		if (directUrls.length === 0) {
			throw new ApplicationError('Enter at least one post or reel URL');
		}
		const options = (params.options ?? {}) as { includeReplies?: boolean };

		return {
			directUrls,
			// Always sent: the Actor reads an empty value as no limit.
			resultsLimit: params.maxComments,
			includeNestedComments: options.includeReplies === true,
		};
	},

	getMaxItems: countComments,

	estimateMaxChargeUsd(input) {
		return countComments(input) * PRICES_USD.comment;
	},
};
