import { ApplicationError } from 'n8n-workflow';
import { toStringList, UseCaseLimit, UseCaseSpec } from '../../useCases';

// Bronze-tier prices of apify~instagram-profile-scraper, in USD.
const PRICES_USD = {
	profile: 0.0023,
	// Charged per profile when the About account section is on.
	aboutAccountPerProfile: 0.006,
};

interface ProfileOptions {
	includeAccountDetails?: boolean;
}

// The Actor returns one item per username and has no count input, so this caps how many of the
// listed usernames are scraped (the first ones).
export const PROFILES: UseCaseLimit = {
	parameter: 'maxProfiles',
	default: 50, // provisional
	min: 1,
	hardMax: 50, // provisional
};

export const spec: UseCaseSpec = {
	actorId: 'apify~instagram-profile-scraper',
	maxResults: PROFILES,
	parameters: ['usernames', 'options'],
	eventPricesUsd: PRICES_USD,

	buildInput(params) {
		const usernames = toStringList(params.usernames).slice(0, params.maxProfiles as number);
		if (usernames.length === 0) {
			throw new ApplicationError('Enter at least one Instagram username');
		}
		const options = (params.options ?? {}) as ProfileOptions;

		return {
			usernames,
			// Always sent: it is a paid add-on.
			includeAboutSection: options.includeAccountDetails === true,
		};
	},

	getMaxItems(input) {
		return (input.usernames as string[]).length;
	},

	estimateMaxChargeUsd(input) {
		const perProfile =
			PRICES_USD.profile + (input.includeAboutSection ? PRICES_USD.aboutAccountPerProfile : 0);
		return (input.usernames as string[]).length * perProfile;
	},
};
