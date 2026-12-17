import { INodeProperties } from 'n8n-workflow';
import { VIDEOS } from './spec';
import { SUBTITLES_NONE, subtitlesOptions } from '../subtitles';

// Plain identifiers: n8n's lint can't read a member expression as a default.
const videosDefault = VIDEOS.default;
const subtitlesDefault = SUBTITLES_NONE;

const displayOptions = {
	show: {
		resource: ['TikTok'],
		operation: ['Get profile videos'],
	},
};

export const properties: INodeProperties[] = [
	{
		displayName: 'Profiles',
		name: 'profiles',
		required: true,
		description:
			'TikTok usernames or user IDs to get videos from, one per line, e.g. "apifylife". Each profile is scraped separately.',
		default: '',
		placeholder: 'apifylife',
		type: 'string',
		typeOptions: {
			rows: 3,
		},
		displayOptions,
	},
	{
		displayName: 'Number of Videos',
		name: VIDEOS.parameter,
		description: 'Maximum number of videos to return for each profile. Each video is charged.',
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
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add Option',
		description: 'Sorting and filters for the videos returned. Date filters cost extra per video.',
		default: {},
		displayOptions,
		options: [
			{
				displayName: 'Exclude Pinned Posts',
				name: 'excludePinnedPosts',
				type: 'boolean',
				default: false,
				description: 'Whether to leave out the videos pinned to the top of each profile',
			},
			{
				displayName: 'Published After',
				name: 'publishedAfter',
				type: 'dateTime',
				default: '',
				description:
					'Return only videos published on or after this date. Costs extra per video. Works only with the Latest and Oldest sorting.',
			},
			{
				displayName: 'Published Before',
				name: 'publishedBefore',
				type: 'dateTime',
				default: '',
				description:
					'Return only videos published on or before this date. Costs extra per video. Works only with the Latest and Oldest sorting.',
			},
			{
				displayName: 'Sort By',
				name: 'sorting',
				type: 'options',
				default: 'latest',
				description: 'Which videos to return first. Date filters work only with Latest and Oldest.',
				options: [
					{ name: 'Latest', value: 'latest' },
					{ name: 'Oldest', value: 'oldest' },
					{ name: 'Popular', value: 'popular' },
				],
			},
		],
	},
];
