import { ApplicationError, IDataObject } from 'n8n-workflow';
import { estimateActorStartUsd, toStringList, UseCaseLimit, UseCaseSpec } from '../../useCases';

// Bronze-tier prices of apify~google-search-scraper, in USD.
const PRICES_USD = {
	actorStartPerGb: 0.00005,
	// One results page holds about 10 results.
	searchPage: 0.0025,
};

// Field names and the add-on objects below are verified against the Actor's input schema.
// The value formats of `countryCode` and `searchLanguage` (the `lr` parameter) are unverified:
// the schema page gives only the examples `us` and `en`. Check them before release.

/** `maxPagesPerQuery` applies to each search term. */
export const PAGES: UseCaseLimit = {
	parameter: 'maxPages',
	default: 1, // provisional
	min: 1,
	hardMax: 5, // provisional
};

/** Search terms times pages: the most results pages, and so the most charged events. */
function countPages(input: IDataObject): number {
	return (input.maxPagesPerQuery as number) * toStringList(input.queries).length;
}

export const spec: UseCaseSpec = {
	actorId: 'apify~google-search-scraper',
	maxResults: PAGES,
	parameters: ['searchTerms', 'options'],
	eventPricesUsd: PRICES_USD,

	buildInput(params) {
		const queries = toStringList(params.searchTerms);
		if (queries.length === 0) {
			throw new ApplicationError('Enter at least one search term');
		}
		const options = (params.options ?? {}) as { country?: string; searchLanguage?: string };
		const country = String(options.country ?? '')
			.trim()
			.toLowerCase();
		const searchLanguage = String(options.searchLanguage ?? '')
			.trim()
			.toLowerCase();

		return {
			// A newline-separated string, as the Actor expects.
			queries: queries.join('\n'),
			// Always sent: the Actor reads an empty value as "no limit".
			maxPagesPerQuery: params.maxPages,
			...(country && { countryCode: country }),
			...(searchLanguage && { searchLanguage }),
			// Keep the Actor's separately priced add-ons off.
			aiOverview: { scrapeFullAiOverview: false },
			aiModeSearch: { enableAiMode: false },
			geminiSearch: { enableGemini: false },
			perplexitySearch: { enablePerplexity: false },
			chatGptSearch: { enableChatGpt: false },
			copilotSearch: { enableCopilot: false },
			focusOnPaidAds: false,
			websiteContentScraper: { enable: false },
			maximumLeadsEnrichmentRecords: 0,
			verifyLeadsEnrichmentEmails: false,
		};
	},

	// The dataset holds one item per results page (its results are arrays inside the item),
	// so the item count is the page count, not the result count.
	getMaxItems: countPages,

	estimateMaxChargeUsd(input) {
		return (
			countPages(input) * PRICES_USD.searchPage + estimateActorStartUsd(PRICES_USD.actorStartPerGb)
		);
	},
};
