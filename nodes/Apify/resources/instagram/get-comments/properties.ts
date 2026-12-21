import { INodeProperties } from 'n8n-workflow';
import { COMMENTS_PER_POST } from './spec';

// Plain identifiers: n8n's lint can't read a member expression as a default.
const commentsDefault = COMMENTS_PER_POST.default;

const displayOptions = {
	show: {
		resource: ['Instagram'],
		operation: ['Get comments'],
	},
};

export const properties: INodeProperties[] = [
	{
		displayName: 'Post or Reel URLs',
		name: 'postUrls',
		required: true,
		description:
			'URLs of Instagram posts or reels to read comments from, one per line, e.g. "https://www.instagram.com/p/Cxyz123/"',
		default: '',
		placeholder: 'https://www.instagram.com/p/Cxyz123/',
		type: 'string',
		typeOptions: {
			rows: 3,
		},
		displayOptions,
	},
	{
		displayName: 'Comments per Post',
		name: COMMENTS_PER_POST.parameter,
		description: 'Maximum number of comments to return for each URL. Each comment is charged.',
		default: commentsDefault,
		type: 'number',
		typeOptions: {
			minValue: COMMENTS_PER_POST.min,
		},
		displayOptions,
	},
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add Option',
		description: 'Extra data to include with the comments',
		default: {},
		displayOptions,
		options: [
			{
				displayName: 'Include Replies',
				name: 'includeReplies',
				type: 'boolean',
				default: false,
				description:
					'Whether to also return replies to each comment. Each reply counts as a result and is charged, so you may get more results than the limit.',
			},
		],
	},
];
