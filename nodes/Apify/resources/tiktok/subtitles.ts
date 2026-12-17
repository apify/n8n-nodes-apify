import { INodePropertyOptions } from 'n8n-workflow';

// Values of the Actors' `downloadSubtitlesOptions` input. Only `NEVER_DOWNLOAD_SUBTITLES` is
// confirmed by the public schema page; the other two are unverified. Check them against the
// input schema before release.
export const SUBTITLES_NONE = 'NEVER_DOWNLOAD_SUBTITLES';
export const SUBTITLES_ONLY = 'DOWNLOAD_SUBTITLES';
export const SUBTITLES_WITH_TRANSCRIPTION = 'DOWNLOAD_AND_TRANSCRIBE_VIDEOS_WITHOUT_SUBTITLES';

// Transcripts are charged per started minute of video, and video length is unbounded, so the
// charge estimate assumes this many minutes for each video.
export const ASSUMED_MAX_MINUTES_PER_VIDEO = 10; // provisional

/** Worst-case transcript charge per video, which is only due for the AI transcription option. */
export function estimateTranscriptUsd(subtitles: unknown, pricePerMinuteUsd: number): number {
	return subtitles === SUBTITLES_WITH_TRANSCRIPTION
		? pricePerMinuteUsd * ASSUMED_MAX_MINUTES_PER_VIDEO
		: 0;
}

export const subtitlesOptions: INodePropertyOptions[] = [
	{ name: 'None', value: SUBTITLES_NONE },
	{ name: 'Subtitles Only (Free)', value: SUBTITLES_ONLY },
	{
		name: 'Subtitles With AI Transcription Fallback',
		value: SUBTITLES_WITH_TRANSCRIPTION,
		description: 'Costs extra per started minute, only for videos without subtitles',
	},
];

export function toSubtitles(value: unknown): string {
	return [SUBTITLES_ONLY, SUBTITLES_WITH_TRANSCRIPTION].includes(value as string)
		? (value as string)
		: SUBTITLES_NONE;
}
