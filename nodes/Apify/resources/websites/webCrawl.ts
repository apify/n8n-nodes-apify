import { ApplicationError, IDataObject, INodePropertyOptions } from 'n8n-workflow';
import { toStringList } from '../useCases';

/** `username~actor-name` of Web Crawl, the pay-per-event successor of Website Content Crawler. */
export const WEB_CRAWL_ACTOR_ID = 'apify~web-crawl';

// Bronze-tier prices of apify~web-crawl, in USD. Only one page event applies to a run,
// depending on the crawler type. There is no run start fee and no add-on.
export const PRICES_USD = {
	// A page loaded without a browser.
	basicPage: 0.0015,
	// A page loaded in a browser.
	browserPage: 0.0038,
};

// Stored `crawlerType` values, verified against the live input schema and real runs: Basic
// charges `basic-page`, Browser charges `browser-page`. Browser needs at least 2048 MB of memory
// (the Actor aborts below that); the node sends no memory, so the Actor's 4096 MB default applies.
export const BASIC_CRAWLER = 'cheerio';
export const BROWSER_CRAWLER = 'playwright:firefox';

// Node-side values of the crawler type option.
export const CRAWLER_TYPES: INodePropertyOptions[] = [
	{
		name: 'Basic: Fast, No JavaScript',
		value: 'basic',
		description: 'Loads pages with a plain HTTP client. Fastest and cheapest.',
	},
	{
		name: 'Browser: Renders JavaScript (Higher Price per Page)',
		value: 'browser',
		description: 'Loads pages in a browser, so JavaScript-rendered content is included',
	},
];

/** The Actor's `crawlerType` for the node's crawler type option. */
export function toActorCrawlerType(value: unknown): string {
	return value === 'browser' ? BROWSER_CRAWLER : BASIC_CRAWLER;
}

/** Price of one loaded page for the Actor input's `crawlerType`. */
export function pagePriceUsd(input: IDataObject): number {
	return input.crawlerType === BROWSER_CRAWLER ? PRICES_USD.browserPage : PRICES_USD.basicPage;
}

/** Start URLs as the Actor expects them, one per line in a text field or an array. */
export function toStartUrls(value: unknown): { url: string }[] {
	const urls = toStringList(value);
	if (urls.length === 0) {
		throw new ApplicationError('Enter at least one URL');
	}
	if (urls.some((url) => !/^https?:\/\//i.test(url))) {
		throw new ApplicationError('URLs must start with http:// or https://');
	}
	return urls.map((url) => ({ url }));
}

/** Fixed input: readable text output and Apify Proxy, which are the Actor's own defaults. */
export const FIXED_INPUT = {
	// Verified against the input schema (enum value, and the Actor's default).
	htmlTransformer: 'readableText',
	proxyConfiguration: { useApifyProxy: true },
};
