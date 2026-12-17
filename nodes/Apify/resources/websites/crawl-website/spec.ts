import { IDataObject } from 'n8n-workflow';
import { toStringList, UseCaseLimit, UseCaseSpec } from '../../useCases';
import {
	FIXED_INPUT,
	PRICES_USD,
	WEB_CRAWL_ACTOR_ID,
	pagePriceUsd,
	toActorCrawlerType,
	toStartUrls,
} from '../webCrawl';

interface CrawlOptions {
	includeUrlGlobs?: string;
	excludeUrlGlobs?: string;
}

export const MAX_PAGES: UseCaseLimit = {
	parameter: 'maxResults',
	default: 10, // provisional
	min: 1,
	hardMax: 100, // provisional
};

export const MAX_DEPTH: UseCaseLimit = {
	parameter: 'maxCrawlDepth',
	default: 20, // provisional
	min: 0,
	hardMax: 20, // provisional
};

export const spec: UseCaseSpec = {
	actorId: WEB_CRAWL_ACTOR_ID,
	maxResults: MAX_PAGES,
	extraLimits: [MAX_DEPTH],
	parameters: ['startUrls', 'crawlerType', 'options'],
	eventPricesUsd: PRICES_USD,

	buildInput(params) {
		const startUrls = toStartUrls(params.startUrls);
		const options = (params.options ?? {}) as CrawlOptions;
		const includeUrlGlobs = toStringList(options.includeUrlGlobs);
		const excludeUrlGlobs = toStringList(options.excludeUrlGlobs);

		return {
			startUrls,
			crawlerType: toActorCrawlerType(params.crawlerType),
			// Always sent: `maxResults` is the only page limit, since the Actor drops `maxCrawlPages`.
			maxResults: params.maxResults,
			maxCrawlDepth: params.maxCrawlDepth,
			// The schema page types the globs as plain strings; Website Content Crawler took
			// `{ glob }` objects. Unverified: check the input schema before release.
			includeUrlGlobs,
			excludeUrlGlobs,
			...FIXED_INPUT,
		};
	},

	getMaxItems: (input: IDataObject) => input.maxResults as number,

	estimateMaxChargeUsd: (input: IDataObject) => (input.maxResults as number) * pagePriceUsd(input),
};
