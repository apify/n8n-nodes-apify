import { INodeProperties } from 'n8n-workflow';
import { POSTS_PER_PROFILE } from './spec';

// Plain identifiers: n8n's lint can't read a member expression as a default.
const postsDefault = POSTS_PER_PROFILE.default;

const displayOptions = {
	show: {
		resource: ['Instagram'],
		operation: ['Get posts'],
	},
};

export const properties: INodeProperties[] = [
	{
		displayName: 'Usernames or URLs',
		name: 'usernames',
		required: true,
		description:
			'Instagram usernames, profile URLs or post URLs, one per line, e.g. "natgeo". Each post is charged.',
		default: '',
		placeholder: 'natgeo',
		type: 'string',
		typeOptions: {
			rows: 3,
		},
		displayOptions,
	},
	{
		displayName: 'Posts per Profile',
		name: POSTS_PER_PROFILE.parameter,
		description: 'Maximum number of posts to return for each profile. Does not apply to post URLs.',
		default: postsDefault,
		type: 'number',
		typeOptions: {
			minValue: POSTS_PER_PROFILE.min,
		},
		displayOptions,
	},
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add Option',
		description: 'Filters and extra data for the posts returned',
		default: {},
		displayOptions,
		options: [
			{
				displayName: 'Detailed Data',
				name: 'detailedData',
				type: 'boolean',
				default: false,
				description: 'Whether to return detailed post data. Costs extra per post.',
			},
			{
				displayName: 'Posts Newer Than',
				name: 'newerThan',
				type: 'string',
				default: '',
				placeholder: '2025-01-31',
				description:
					'Return only posts newer than this date, as YYYY-MM-DD or a relative time such as "2 weeks". Does not apply to post URLs.',
			},
			{
				displayName: 'Skip Pinned Posts',
				name: 'skipPinnedPosts',
				type: 'boolean',
				default: false,
				description: 'Whether to leave out posts pinned to the top of a profile',
			},
		],
	},
];
