import { INodeProperties } from 'n8n-workflow';
import { RESULTS_PER_HASHTAG } from './spec';

// Plain identifiers: n8n's lint can't read a member expression as a default.
const resultsDefault = RESULTS_PER_HASHTAG.default;

const displayOptions = {
	show: {
		resource: ['Instagram'],
		operation: ['Search hashtag'],
	},
};

export const properties: INodeProperties[] = [
	{
		displayName: 'Hashtags or Keywords',
		name: 'hashtags',
		required: true,
		description:
			'Hashtags or keywords to search, one per line, with or without "#". Each line is one search: several words on one line become a single hashtag, unless keyword search is on.',
		default: '',
		placeholder: 'travel',
		type: 'string',
		typeOptions: {
			rows: 3,
		},
		displayOptions,
	},
	{
		displayName: 'Content Type',
		name: 'contentType',
		type: 'options',
		description: 'Whether to return posts or reels',
		default: 'posts',
		options: [
			{ name: 'Posts', value: 'posts' },
			{ name: 'Reels', value: 'reels' },
		],
		displayOptions,
	},
	{
		displayName: 'Results per Hashtag',
		name: RESULTS_PER_HASHTAG.parameter,
		description:
			'Maximum number of posts or reels to return for each hashtag or keyword. Each result is charged.',
		default: resultsDefault,
		type: 'number',
		typeOptions: {
			minValue: RESULTS_PER_HASHTAG.min,
		},
		displayOptions,
	},
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add Option',
		description: 'Extra search settings',
		default: {},
		displayOptions,
		options: [
			{
				displayName: 'Search by Keyword Instead of Hashtag',
				name: 'keywordSearch',
				type: 'boolean',
				default: false,
				description:
					'Whether to search for keywords instead of hashtags. Keywords can have several words, e.g. "street food".',
			},
		],
	},
];
