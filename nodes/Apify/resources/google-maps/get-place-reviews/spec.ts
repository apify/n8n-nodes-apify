import { ApplicationError, IDataObject } from 'n8n-workflow';
import { estimateActorStartUsd, toStringList, UseCaseLimit, UseCaseSpec } from '../../useCases';

// Bronze-tier prices of compass~google-maps-reviews-scraper, in USD.
const PRICES_USD = {
	actorStartPerGb: 0.00005,
	review: 0.00045,
};

interface ReviewOptions {
	sort?: string;
	newerThan?: string;
	origin?: string;
}

/** The Actor returns one dataset item per review, up to `maxReviews` for each place. */
function countReviews(input: IDataObject): number {
	const places =
		((input.startUrls as IDataObject[] | undefined)?.length ?? 0) +
		((input.placeIds as string[] | undefined)?.length ?? 0);
	return places * (input.maxReviews as number);
}

export const REVIEWS_PER_PLACE: UseCaseLimit = {
	parameter: 'maxReviews',
	default: 20, // provisional
	min: 1,
	hardMax: 200, // provisional
};

export const spec: UseCaseSpec = {
	actorId: 'compass~google-maps-reviews-scraper',
	maxResults: REVIEWS_PER_PLACE,
	parameters: ['placeUrls', 'placeIds', 'language', 'personalData', 'options'],
	eventPricesUsd: PRICES_USD,

	buildInput(params) {
		const placeUrls = toStringList(params.placeUrls);
		const placeIds = toStringList(params.placeIds);
		if (placeUrls.length === 0 && placeIds.length === 0) {
			throw new ApplicationError('Enter at least one place URL or place ID');
		}
		const options = (params.options ?? {}) as ReviewOptions;
		const newerThan = String(options.newerThan ?? '').trim();

		return {
			...(placeUrls.length > 0 && { startUrls: placeUrls.map((url) => ({ url })) }),
			...(placeIds.length > 0 && { placeIds }),
			// Always sent: the Actor reads an empty value as "all reviews".
			maxReviews: params.maxReviews,
			language: String(params.language ?? '').trim() || 'en',
			personalData: params.personalData === true,
			// Enum values other than `newest` and `all` are unverified (the public schema page
			// shows only those). Check them against the input schema before release.
			...(options.sort && { reviewsSort: options.sort }),
			...(newerThan && { reviewsStartDate: newerThan }),
			...(options.origin && { reviewsOrigin: options.origin }),
		};
	},

	getMaxItems: countReviews,

	estimateMaxChargeUsd(input) {
		return (
			countReviews(input) * PRICES_USD.review + estimateActorStartUsd(PRICES_USD.actorStartPerGb)
		);
	},
};
