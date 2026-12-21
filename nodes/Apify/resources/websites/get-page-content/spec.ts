import { IDataObject } from 'n8n-workflow';
import { UseCaseLimit, UseCaseSpec } from '../../useCases';
import {
	FIXED_INPUT,
	PRICES_USD,
	WEB_CRAWL_ACTOR_ID,
	pagePriceUsd,
	toActorCrawlerType,
	toStartUrls,
} from '../webCrawl';

// Not node parameters: the operation fetches exactly one page, so both counts are fixed.
// The executor falls back to `default` for a parameter the node doesn't have.
export const MAX_PAGES: UseCaseLimit = {
	parameter: 'maxResults',
	default: 1,
	min: 1,
	hardMax: 1,
};

export const spec: UseCaseSpec = {
	actorId: WEB_CRAWL_ACTOR_ID,
	maxResults: MAX_PAGES,
	parameters: ['url', 'options'],
	eventPricesUsd: PRICES_USD,

	buildInput(params) {
		const options = (params.options ?? {}) as { crawlerType?: string };
		return {
			startUrls: toStartUrls(params.url).slice(0, 1),
			crawlerType: toActorCrawlerType(options.crawlerType),
			// Always sent. Sitemaps ignore `maxCrawlDepth: 0` (known Actor bug), so `maxResults: 1`
			// is what really limits the run to this page.
			maxResults: 1,
			maxCrawlDepth: 0,
			includeUrlGlobs: [],
			excludeUrlGlobs: [],
			...FIXED_INPUT,
		};
	},

	getMaxItems: (input: IDataObject) => input.maxResults as number,

	estimateMaxChargeUsd: (input: IDataObject) => (input.maxResults as number) * pagePriceUsd(input),
};
