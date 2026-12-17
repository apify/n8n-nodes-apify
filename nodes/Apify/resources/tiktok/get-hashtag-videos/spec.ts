import { ApplicationError } from 'n8n-workflow';
import { toStringList, UseCaseLimit, UseCaseSpec } from '../../useCases';
import { estimateTranscriptUsd, toSubtitles } from '../subtitles';

// Bronze-tier prices of clockworks~tiktok-hashtag-scraper, in USD. There is no start fee.
const PRICES_USD = {
	video: 0.002,
	// Charged per started minute of video, only for the AI transcription option.
	transcriptPerMinute: 0.041,
};

export const VIDEOS: UseCaseLimit = {
	parameter: 'maxVideos',
	default: 20, // provisional
	min: 1,
	hardMax: 200, // provisional
};

/** `resultsPerPage` applies to each hashtag. */
function countVideos(input: { resultsPerPage?: unknown; hashtags?: unknown }): number {
	return (input.resultsPerPage as number) * (input.hashtags as string[]).length;
}

export const spec: UseCaseSpec = {
	actorId: 'clockworks~tiktok-hashtag-scraper',
	maxResults: VIDEOS,
	parameters: ['hashtags', 'subtitles'],
	eventPricesUsd: PRICES_USD,

	buildInput(params) {
		const hashtags = toStringList(params.hashtags);
		if (hashtags.length === 0) {
			throw new ApplicationError('Enter at least one hashtag');
		}

		return {
			hashtags,
			// Always sent: the Actor reads an empty value as "no limit".
			resultsPerPage: params.maxVideos,
			downloadSubtitlesOptions: toSubtitles(params.subtitles),
			// Keep the Actor's separately priced add-ons off.
			shouldDownloadVideos: false,
			shouldDownloadCovers: false,
			shouldDownloadSlideshowImages: false,
		};
	},

	getMaxItems: countVideos,

	estimateMaxChargeUsd(input) {
		const perVideo =
			PRICES_USD.video +
			estimateTranscriptUsd(input.downloadSubtitlesOptions, PRICES_USD.transcriptPerMinute);
		return countVideos(input) * perVideo;
	},
};
