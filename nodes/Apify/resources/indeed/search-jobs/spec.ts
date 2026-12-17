import { ApplicationError, IDataObject } from 'n8n-workflow';
import { toStringList, UseCaseLimit, UseCaseSpec } from '../../useCases';

// Bronze-tier prices of misceres~indeed-scraper, in USD. It has no run start fee or add-ons.
const PRICES_USD = {
	jobListing: 0.005,
};

/** The Actor applies `maxItemsPerSearch` to the keyword search and to each start URL. */
function countSearches(input: IDataObject): number {
	const keyword = String(input.position ?? '').length > 0 ? 1 : 0;
	return keyword + (input.startUrls as unknown[]).length;
}

function countJobs(input: IDataObject): number {
	return (input.maxItemsPerSearch as number) * countSearches(input);
}

export const JOBS: UseCaseLimit = {
	parameter: 'maxJobs',
	default: 20, // provisional
	min: 1,
	hardMax: 100, // provisional
};

export const spec: UseCaseSpec = {
	actorId: 'misceres~indeed-scraper',
	maxResults: JOBS,
	parameters: ['position', 'location', 'country', 'options'],
	eventPricesUsd: PRICES_USD,

	buildInput(params) {
		const position = String(params.position ?? '').trim();
		const options = (params.options ?? {}) as { startUrls?: unknown; companyDetails?: boolean };
		const startUrls = toStringList(options.startUrls);
		if (!position && startUrls.length === 0) {
			throw new ApplicationError('Enter a job title or keywords, or at least one start URL');
		}
		const location = String(params.location ?? '').trim();

		return {
			// Always sent: the Actor reads an empty value as "no limit".
			maxItemsPerSearch: params.maxJobs,
			position,
			...(location && { location }),
			country:
				String(params.country ?? '')
					.trim()
					.toUpperCase() || 'US',
			startUrls: startUrls.map((url) => ({ url })),
			parseCompanyDetails: options.companyDetails === true,
			saveOnlyUniqueItems: true,
		};
	},

	getMaxItems: countJobs,

	estimateMaxChargeUsd(input) {
		return countJobs(input) * PRICES_USD.jobListing;
	},
};
