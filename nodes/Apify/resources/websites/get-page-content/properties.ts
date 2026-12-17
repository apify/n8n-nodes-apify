import { INodeProperties } from 'n8n-workflow';
import { CRAWLER_TYPES } from '../webCrawl';

const displayOptions = {
	show: {
		resource: ['Websites'],
		operation: ['Get page content'],
	},
};

export const properties: INodeProperties[] = [
	{
		displayName: 'URL',
		name: 'url',
		required: true,
		description: 'The web page to read, e.g. "https://docs.apify.com/academy"',
		default: '',
		placeholder: 'https://docs.apify.com/academy',
		type: 'string',
		displayOptions,
	},
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add Option',
		description: 'How the page is loaded. The Browser crawler costs more per page.',
		default: {},
		displayOptions,
		options: [
			{
				displayName: 'Crawler Type',
				name: 'crawlerType',
				type: 'options',
				default: 'basic',
				description:
					'How the page is loaded. Basic is fast and cheap but does not run JavaScript. Browser renders JavaScript and costs more.',
				options: CRAWLER_TYPES,
			},
		],
	},
];
