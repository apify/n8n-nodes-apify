import { ApplicationError, IDataObject } from 'n8n-workflow';
import { toStringList, UseCaseLimit, UseCaseSpec } from '../../useCases';
import { estimateTranscriptUsd, toSubtitles } from '../subtitles';

// Bronze-tier prices of clockworks~tiktok-profile-scraper, in USD. There is no start fee.
const PRICES_USD = {
	video: 0.002,
	// Charged per video when either date is set.
	dateFilterPerVideo: 0.001,
	// Charged per started minute of video, only for the AI transcription option.
	transcriptPerMinute: 0.041,
};

// Enum values of `profileSorting` are unverified: the public schema page shows only `latest`
// in its example. Check them against the input schema before release.
const SORTINGS = ['latest', 'popular', 'oldest'];

interface ProfileOptions {
	sorting?: string;
	excludePinnedPosts?: boolean;
	publishedAfter?: string;
	publishedBefore?: string;
}

export const VIDEOS: UseCaseLimit = {
	parameter: 'maxVideos',
	default: 20, // provisional
	min: 1,
	hardMax: 200, // provisional
};

/** `resultsPerPage` applies to each profile. */
function countVideos(input: IDataObject): number {
	return (input.resultsPerPage as number) * (input.profiles as string[]).length;
}

/** A date as `YYYY-MM-DD`, or undefined when empty. */
function toDate(value: unknown): string | undefined {
	const date = String(value ?? '')
		.trim()
		.slice(0, 10);
	return date || undefined;
}

export const spec: UseCaseSpec = {
	actorId: 'clockworks~tiktok-profile-scraper',
	maxResults: VIDEOS,
	parameters: ['profiles', 'subtitles', 'options'],
	eventPricesUsd: PRICES_USD,

	buildInput(params) {
		const profiles = toStringList(params.profiles);
		if (profiles.length === 0) {
			throw new ApplicationError('Enter at least one profile');
		}
		const options = (params.options ?? {}) as ProfileOptions;
		const sorting = SORTINGS.includes(options.sorting as string) ? options.sorting : 'latest';
		const publishedAfter = toDate(options.publishedAfter);
		const publishedBefore = toDate(options.publishedBefore);

		return {
			profiles,
			// Always sent: the Actor reads an empty value as "no limit".
			resultsPerPage: params.maxVideos,
			profileScrapeSections: ['videos'],
			profileSorting: sorting,
			excludePinnedPosts: options.excludePinnedPosts === true,
			...(publishedAfter && { oldestPostDateUnified: publishedAfter }),
			...(publishedBefore && { newestPostDate: publishedBefore }),
			downloadSubtitlesOptions: toSubtitles(params.subtitles),
			// Keep the Actor's separately priced add-ons off.
			maxFollowersPerProfile: 0,
			maxFollowingPerProfile: 0,
			commentsPerPost: 0,
			topLevelCommentsPerPost: 0,
			maxRepliesPerComment: 0,
			shouldDownloadVideos: false,
			shouldDownloadCovers: false,
			shouldDownloadSlideshowImages: false,
			shouldDownloadAvatars: false,
		};
	},

	getMaxItems: countVideos,

	estimateMaxChargeUsd(input) {
		const dateFiltered = Boolean(input.oldestPostDateUnified || input.newestPostDate);
		const perVideo =
			PRICES_USD.video +
			(dateFiltered ? PRICES_USD.dateFilterPerVideo : 0) +
			estimateTranscriptUsd(input.downloadSubtitlesOptions, PRICES_USD.transcriptPerMinute);
		return countVideos(input) * perVideo;
	},
};
