import { INodeProperties } from 'n8n-workflow';
import { POSTS_PER_PAGE } from './spec';

// A plain identifier: n8n's lint can't read a member expression as a default.
const postsPerPageDefault = POSTS_PER_PAGE.default;

const displayOptions = {
	show: {
		resource: ['Facebook'],
		operation: ['Get page posts'],
	},
};

export const properties: INodeProperties[] = [
	{
		displayName: 'Page URLs',
		name: 'pageUrls',
		required: true,
		description:
			'Facebook page URLs, one per line, e.g. "https://www.facebook.com/humansofnewyork". Only public pages work, not personal profiles.',
		default: '',
		placeholder: 'https://www.facebook.com/humansofnewyork',
		type: 'string',
		typeOptions: {
			rows: 3,
		},
		displayOptions,
	},
	{
		displayName: 'Posts per Page',
		name: POSTS_PER_PAGE.parameter,
		description: 'Maximum number of posts to return for each page. Each post is charged.',
		default: postsPerPageDefault,
		type: 'number',
		typeOptions: {
			minValue: POSTS_PER_PAGE.min,
		},
		displayOptions,
	},
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add Option',
		description: 'Optional filters. Using either date filter costs extra per post.',
		default: {},
		displayOptions,
		options: [
			{
				displayName: 'Include Video Transcript',
				name: 'includeTranscript',
				type: 'boolean',
				default: false,
				description: 'Whether to include the transcript of video posts, when one is available',
			},
			{
				displayName: 'Posts Newer Than',
				name: 'newerThan',
				type: 'string',
				default: '',
				placeholder: '2024-01-01',
				description:
					'Return only posts newer than this date, e.g. "2024-01-01" or "3 months". Costs extra per post.',
			},
			{
				displayName: 'Posts Older Than',
				name: 'olderThan',
				type: 'string',
				default: '',
				placeholder: '2024-12-31',
				description:
					'Return only posts older than this date, e.g. "2024-12-31" or "1 month". Costs extra per post.',
			},
		],
	},
];
