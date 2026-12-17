import { INodeProperties } from 'n8n-workflow';
import {
	SHORTS,
	SUBTITLE_LANGUAGES,
	TRANSCRIPTION_AI_FALLBACK,
	TRANSCRIPTION_NONE,
	TRANSCRIPTION_SUBTITLES,
	VIDEOS,
} from './spec';

// Plain identifiers: n8n's lint can't read a member expression as a default.
const videosDefault = VIDEOS.default;
const shortsDefault = SHORTS.default;
const transcriptionNone = TRANSCRIPTION_NONE;

const displayOptions = {
	show: {
		resource: ['YouTube'],
		operation: ['Search videos'],
	},
};

export const properties: INodeProperties[] = [
	{
		displayName: 'Search Terms',
		name: 'searchTerms',
		description:
			'What to search for on YouTube, one search term per line, e.g. "web scraping tutorials". Each term is searched separately. Enter search terms, URLs, or both.',
		default: '',
		placeholder: 'web scraping tutorials',
		type: 'string',
		typeOptions: {
			rows: 3,
		},
		displayOptions,
	},
	{
		displayName: 'URLs',
		name: 'urls',
		description:
			'YouTube video, channel, playlist or search results page URLs, one per line. Enter search terms, URLs, or both.',
		default: '',
		placeholder: 'https://www.youtube.com/@apify',
		type: 'string',
		typeOptions: {
			rows: 3,
		},
		displayOptions,
	},
	{
		displayName: 'Number of Videos',
		name: VIDEOS.parameter,
		description:
			'Maximum number of videos to return for each search term or URL. Each video is charged.',
		default: videosDefault,
		type: 'number',
		typeOptions: {
			minValue: VIDEOS.min,
		},
		displayOptions,
	},
	{
		displayName: 'Number of Shorts',
		name: SHORTS.parameter,
		description:
			'Maximum number of YouTube Shorts to return for each search term or URL, in addition to the videos. Leave at 0 for no Shorts. Each Short is charged like a video.',
		default: shortsDefault,
		type: 'number',
		typeOptions: {
			minValue: SHORTS.min,
		},
		displayOptions,
	},
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add Option',
		description:
			'Optional date filter and subtitles. The date filter and AI transcription cost extra.',
		default: {},
		displayOptions,
		options: [
			{
				displayName: 'Published After',
				name: 'publishedAfter',
				type: 'dateTime',
				default: '',
				description:
					'Return only channel videos published after this date. Applies to channel URLs only, and costs extra per video.',
			},
			{
				displayName: 'Subtitle Language',
				name: 'subtitleLanguage',
				type: 'options',
				default: 'en',
				options: SUBTITLE_LANGUAGES,
				description: 'Language of the subtitles to return',
			},
			{
				displayName: 'Subtitles and Transcription',
				name: 'transcription',
				type: 'options',
				default: transcriptionNone,
				description:
					'Whether to add subtitles as plain text to each video. AI transcription is charged per started minute, only for videos without subtitles.',
				options: [
					{ name: 'None', value: TRANSCRIPTION_NONE },
					{ name: 'Subtitles Only (Free)', value: TRANSCRIPTION_SUBTITLES },
					{
						name: 'Subtitles With AI Transcription as Fallback (Paid)',
						value: TRANSCRIPTION_AI_FALLBACK,
					},
				],
			},
		],
	},
];
