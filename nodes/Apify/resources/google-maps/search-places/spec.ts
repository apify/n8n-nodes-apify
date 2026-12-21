import { ApplicationError, IDataObject } from 'n8n-workflow';
import { toLanguageCode } from '../languages';
import { PLACE_CATEGORIES } from './categories';
import { estimateActorStartUsd, toStringList, UseCaseLimit, UseCaseSpec } from '../../useCases';

// Bronze-tier prices of compass~crawler-google-places, in USD.
const PRICES_USD = {
	actorStartPerGb: 0.00005,
	place: 0.003,
	// Charged per place for each search filter turned on.
	filterAppliedPerPlace: 0.001,
	review: 0.0005,
};

// Field names and enum values (`searchMatching`, `placeMinimumStars`, `website`) are verified
// against the Actor's input schema.
const EXACT_NAME_MATCH = 'only_exact';
const WEBSITE_FILTERS = ['withWebsite', 'withoutWebsite'];

interface SearchFilters {
	categories?: string;
	exactNameMatch?: boolean;
	minimumStars?: string;
	website?: string;
	skipClosedPlaces?: boolean;
}

/** How many search filters `input` turns on, each charged per place. */
function countFilters(input: IDataObject): number {
	return [
		Array.isArray(input.categoryFilterWords) && input.categoryFilterWords.length > 0,
		input.searchMatching === EXACT_NAME_MATCH,
		Boolean(input.placeMinimumStars),
		WEBSITE_FILTERS.includes(input.website as string),
		input.skipClosedPlaces === true,
	].filter(Boolean).length;
}

/** `maxCrawledPlacesPerSearch` applies to each search term. */
function countPlaces(input: IDataObject): number {
	return (
		(input.maxCrawledPlacesPerSearch as number) * (input.searchStringsArray as string[]).length
	);
}

export const PLACES: UseCaseLimit = {
	parameter: 'maxPlaces',
	default: 20, // provisional
	min: 1,
	hardMax: 200, // provisional
};

export const REVIEWS_PER_PLACE: UseCaseLimit = {
	parameter: 'maxReviewsPerPlace',
	default: 0, // provisional
	min: 0,
	hardMax: 20, // provisional
};

export const spec: UseCaseSpec = {
	actorId: 'compass~crawler-google-places',
	maxResults: PLACES,
	extraLimits: [REVIEWS_PER_PLACE],
	parameters: ['searchTerms', 'location', 'language', 'filters'],
	eventPricesUsd: PRICES_USD,

	buildInput(params) {
		const searchStringsArray = toStringList(params.searchTerms);
		if (searchStringsArray.length === 0) {
			throw new ApplicationError('Enter at least one search term');
		}
		const filters = (params.filters ?? {}) as SearchFilters;
		const location = String(params.location ?? '').trim();
		// The Actor's category values are lowercase and it rejects any other spelling.
		const categories = toStringList(filters.categories).map((category) => category.toLowerCase());
		const unknownCategory = categories.find((category) => !PLACE_CATEGORIES.includes(category));
		if (unknownCategory) {
			throw new ApplicationError(
				`Place category "${unknownCategory}" is not a Google Maps category. Use one such as "coffee shop" or "restaurant"`,
			);
		}
		const language = toLanguageCode(params.language);

		return {
			searchStringsArray,
			...(location && { locationQuery: location }),
			// Always sent: the Actor reads an empty value as "no limit".
			maxCrawledPlacesPerSearch: params.maxPlaces,
			maxReviews: params.maxReviewsPerPlace,
			language,
			...(categories.length > 0 && { categoryFilterWords: categories }),
			searchMatching: filters.exactNameMatch ? EXACT_NAME_MATCH : 'all',
			...(filters.minimumStars && { placeMinimumStars: filters.minimumStars }),
			website: filters.website || 'allPlaces',
			skipClosedPlaces: filters.skipClosedPlaces === true,
			// Keep the Actor's separately priced add-ons off.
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
	},

	getMaxItems: countPlaces,

	estimateMaxChargeUsd(input) {
		const perPlace =
			PRICES_USD.place +
			PRICES_USD.filterAppliedPerPlace * countFilters(input) +
			PRICES_USD.review * (input.maxReviews as number);
		return countPlaces(input) * perPlace + estimateActorStartUsd(PRICES_USD.actorStartPerGb);
	},
};
