import { ApplicationError, IDataObject } from 'n8n-workflow';
import { toStringList, UseCaseLimit, UseCaseSpec } from '../../useCases';

// Bronze-tier prices of apify~facebook-ads-scraper, in USD. It has no start fee.
const PRICES_USD = {
	ad: 0.005,
};

// The Actor's `activeStatus` accepts "Active", "Inactive" and "Active and inactive", but the
// public schema page lists no exact strings. These values are unverified: `active` and
// `inactive` are guesses, and an empty string (the schema's own example) is assumed to mean
// both. Check them against the input schema before release.
const ACTIVE_STATUS_INPUT: Record<string, string> = {
	active: 'active',
	inactive: 'inactive',
	all: '',
};

interface AdOptions {
	activeStatus?: string;
	newerThan?: string;
	olderThan?: string;
}

/** `resultsLimit` applies to each URL. */
function countAds(input: IDataObject): number {
	return (input.resultsLimit as number) * (input.startUrls as IDataObject[]).length;
}

export const ADS_PER_URL: UseCaseLimit = {
	parameter: 'maxAds',
	default: 20, // provisional
	min: 1,
	hardMax: 200, // provisional
};

export const spec: UseCaseSpec = {
	actorId: 'apify~facebook-ads-scraper',
	maxResults: ADS_PER_URL,
	parameters: ['adUrls', 'options'],
	eventPricesUsd: PRICES_USD,

	buildInput(params) {
		const adUrls = toStringList(params.adUrls);
		if (adUrls.length === 0) {
			throw new ApplicationError('Enter at least one Ad Library URL or Facebook page URL');
		}
		const options = (params.options ?? {}) as AdOptions;
		const newerThan = String(options.newerThan ?? '').trim();
		const olderThan = String(options.olderThan ?? '').trim();

		return {
			startUrls: adUrls.map((url) => ({ url })),
			// Always sent: the Actor reads an empty value as "as many as possible".
			resultsLimit: params.maxAds,
			activeStatus: ACTIVE_STATUS_INPUT[options.activeStatus ?? 'all'] ?? '',
			...(newerThan && { onlyAdsNewerThan: newerThan }),
			...(olderThan && { onlyAdsOlderThan: olderThan }),
			// Keep the Actor's separately priced and unused modes off.
			enrichWithEcommerceData: false,
			onlyTotal: false,
			includeAboutPage: false,
			isDetailsPerAd: false,
		};
	},

	getMaxItems: countAds,

	estimateMaxChargeUsd(input) {
		return countAds(input) * PRICES_USD.ad;
	},
};
