import { INodeProperties } from 'n8n-workflow';
import { VIDEOS } from './spec';
import { SUBTITLES_NONE, subtitlesOptions } from '../subtitles';

// Plain identifiers: n8n's lint can't read a member expression as a default.
const videosDefault = VIDEOS.default;
const subtitlesDefault = SUBTITLES_NONE;

const displayOptions = {
	show: {
		resource: ['TikTok'],
		operation: ['Get hashtag videos'],
	},
};

export const properties: INodeProperties[] = [
	{
		displayName: 'Hashtags',
		name: 'hashtags',
		required: true,
		description:
			'TikTok hashtags to get videos for, one per line, with or without the #, e.g. "travel". Each hashtag is scraped separately.',
		default: '',
		placeholder: 'travel',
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
			'Maximum number of videos to return for each hashtag. Each video is charged. TikTok returns at most about 800 per hashtag.',
		default: videosDefault,
		type: 'number',
		typeOptions: {
			minValue: VIDEOS.min,
		},
		displayOptions,
	},
	{
		displayName: 'Subtitles',
		name: 'subtitles',
		type: 'options',
		description:
			'Whether to add video subtitles. AI transcription of videos without subtitles costs extra for every started minute of video.',
		default: subtitlesDefault,
		options: subtitlesOptions,
		displayOptions,
	},
];
