import { INodeProperties } from 'n8n-workflow';
import { REELS_PER_PROFILE } from './spec';

// Plain identifiers: n8n's lint can't read a member expression as a default.
const reelsDefault = REELS_PER_PROFILE.default;

const displayOptions = {
	show: {
		resource: ['Instagram'],
		operation: ['Get reels'],
	},
};

export const properties: INodeProperties[] = [
	{
		displayName: 'Usernames or URLs',
		name: 'usernames',
		required: true,
		description:
			'Instagram usernames, profile URLs, profile IDs, reel URLs or audio URLs, one per line, e.g. "natgeo". Each reel is charged.',
		default: '',
		placeholder: 'natgeo',
		type: 'string',
		typeOptions: {
			rows: 3,
		},
		displayOptions,
	},
	{
		displayName: 'Reels per Profile',
		name: REELS_PER_PROFILE.parameter,
		description: 'Maximum number of reels to return for each profile. Does not apply to reel URLs.',
		default: reelsDefault,
		type: 'number',
		typeOptions: {
			minValue: REELS_PER_PROFILE.min,
		},
		displayOptions,
	},
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add Option',
		description: 'Filters and extra data for the reels returned',
		default: {},
		displayOptions,
		options: [
			{
				displayName: 'Include Transcript',
				name: 'includeTranscript',
				type: 'boolean',
				default: false,
				description:
					'Whether to add a text transcript of each reel. Costs extra for every minute of video.',
			},
			{
				displayName: 'Reels Newer Than',
				name: 'newerThan',
				type: 'string',
				default: '',
				placeholder: '2025-01-31',
				description:
					'Return only reels newer than this date, as YYYY-MM-DD or a relative time such as "2 weeks". Does not apply to audio URLs.',
			},
			{
				displayName: 'Skip Pinned Reels',
				name: 'skipPinnedReels',
				type: 'boolean',
				default: false,
				description: 'Whether to leave out reels pinned to the top of a profile',
			},
		],
	},
];
