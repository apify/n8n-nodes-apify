import { ApplicationError, IDataObject } from 'n8n-workflow';
import { toStringList, UseCaseLimit, UseCaseSpec } from '../../useCases';

// Bronze-tier prices of apify~instagram-reel-scraper, in USD.
const PRICES_USD = {
	// Flat fee per run, not per GB.
	actorStart: 0.001,
	reel: 0.0023,
	// Charged per started minute of video, for each reel.
	transcriptPerMinute: 0.041,
};

// Video length is unbounded, so the transcript estimate assumes this many started minutes per
// reel. Reels can run up to about 3 minutes, but longer ones may come back.
const ASSUMED_MAX_MINUTES_PER_VIDEO = 3; // provisional

interface ReelOptions {
	newerThan?: string;
	skipPinnedReels?: boolean;
	includeTranscript?: boolean;
}

export const REELS_PER_PROFILE: UseCaseLimit = {
	parameter: 'maxReels',
	default: 20, // provisional
	min: 1,
	hardMax: 100, // provisional
};

/** `resultsLimit` applies to each profile, so this is an upper bound (reel URLs give one reel). */
function countReels(input: IDataObject): number {
	return (input.username as string[]).length * (input.resultsLimit as number);
}

export const spec: UseCaseSpec = {
	actorId: 'apify~instagram-reel-scraper',
	maxResults: REELS_PER_PROFILE,
	parameters: ['usernames', 'options'],
	eventPricesUsd: PRICES_USD,

	buildInput(params) {
		const username = toStringList(params.usernames);
		if (username.length === 0) {
			throw new ApplicationError('Enter at least one username, profile URL, reel URL or audio URL');
		}
		const options = (params.options ?? {}) as ReelOptions;
		const newerThan = String(options.newerThan ?? '').trim();

		return {
			username,
			// Always sent: the Actor reads an empty value as no limit.
			resultsLimit: params.maxReels,
			...(newerThan && { onlyPostsNewerThan: newerThan }),
			// The Actor's own name for this filter is `skipPinnedPosts`.
			skipPinnedPosts: options.skipPinnedReels === true,
			includeTranscript: options.includeTranscript === true,
			// Keep the Actor's other priced add-ons and filters off.
			includeSharesCount: false,
			includeDownloadedVideo: false,
			skipTrialReels: false,
		};
	},

	getMaxItems: countReels,

	estimateMaxChargeUsd(input) {
		const perReel =
			PRICES_USD.reel +
			(input.includeTranscript
				? PRICES_USD.transcriptPerMinute * ASSUMED_MAX_MINUTES_PER_VIDEO
				: 0);
		return countReels(input) * perReel + PRICES_USD.actorStart;
	},
};
