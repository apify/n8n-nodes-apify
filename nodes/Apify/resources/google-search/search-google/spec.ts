import { ApplicationError, IDataObject } from 'n8n-workflow';
import { estimateActorStartUsd, toStringList, UseCaseLimit, UseCaseSpec } from '../../useCases';

// Bronze-tier prices of apify~google-search-scraper, in USD.
const PRICES_USD = {
	actorStartPerGb: 0.00005,
	// One results page holds about 10 results.
	searchPage: 0.0025,
};

// Field names, the add-on objects and the value formats below are verified against the Actor's
// input schema and live runs: `countryCode` is a lowercase ISO 3166 code (`gl`), `searchLanguage`
// a Google language code (`lr`) whose Chinese values are mixed case (`zh-CN`). The Actor rejects
// any other value, so they are checked here to fail before a run starts.
const COUNTRY_CODES = [
	'af al dz as ad ao ai aq ag ar am aw au at az bs bh bd bb by be bz bj bm bt bo ba bw bv',
	'br io bn bg bf bi kh cm ca cv ky cf td cl cn cx cc co km cg cd ck cr ci hr cu cy cz dk',
	'dj dm do ec eg sv gq er ee et fk fo fj fi fr gf pf tf ga gm ge de gh gi gr gl gd gp gu',
	'gt gn gw gy ht hm va hn hk hu is in id ir iq ie il it jm jp jo kz ke ki kp kr kw kg la',
	'lv lb ls lr ly li lt lu mo mk mg mw my mv ml mt mh mq mr mu yt mx fm md mc mn me ms ma',
	'mz mm na nr np nl an nc nz ni ne ng nu nf mp no om pk pw ps pa pg py pe ph pn pl pt pr',
	'qa re ro ru rw sh kn lc pm vc ws sm st sa sn rs sc sl sg sk si sb so za gs es lk sd sr',
	'sj sz se ch sy tw tj tz th tl tg tk to tt tn tr tm tc tv ug ua ae gb us um uy uz vu ve',
	'vn vg vi wf eh ye zm zw',
]
	.join(' ')
	.split(' ');

const SEARCH_LANGUAGES = [
	'ar bg ca cs da de el en es et fi fr hr hu id is it iw ja ko lt lv nl no pl pt ro ru sk',
	'sl sr sv th tr uk zh-CN zh-TW',
]
	.join(' ')
	.split(' ');

/** Google's current code for Hebrew is `he`; the Actor's list still has the legacy `iw`. */
const LANGUAGE_ALIASES: Record<string, string> = { he: 'iw' };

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
		if (country && !COUNTRY_CODES.includes(country)) {
			throw new ApplicationError(
				`Country "${options.country}" is not supported. Use a two-letter country code such as "us", "de" or "gb"`,
			);
		}
		const requestedLanguage = String(options.searchLanguage ?? '')
			.trim()
			.toLowerCase();
		const searchLanguage = requestedLanguage
			? SEARCH_LANGUAGES.find(
					(code) =>
						code.toLowerCase() === (LANGUAGE_ALIASES[requestedLanguage] ?? requestedLanguage),
				)
			: undefined;
		if (requestedLanguage && !searchLanguage) {
			throw new ApplicationError(
				`Search language "${options.searchLanguage}" is not supported. Use a language code such as "en", "de" or "zh-CN"`,
			);
		}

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
