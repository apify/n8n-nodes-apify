import { INodeProperties } from 'n8n-workflow';
import { CRAWLER_TYPES } from '../webCrawl';
import { MAX_DEPTH, MAX_PAGES } from './spec';

// Plain identifiers: n8n's lint can't read a member expression as a default.
const maxPagesDefault = MAX_PAGES.default;
const maxDepthDefault = MAX_DEPTH.default;

const displayOptions = {
	show: {
		resource: ['Websites'],
		operation: ['Crawl website'],
	},
};

export const properties: INodeProperties[] = [
	{
		displayName: 'Start URLs',
		name: 'startUrls',
		required: true,
		description:
			'Where to start crawling, one URL per line, e.g. "https://docs.apify.com/academy". Each start URL and the pages under its path are crawled.',
		default: '',
		placeholder: 'https://docs.apify.com/academy',
		type: 'string',
		typeOptions: {
			rows: 3,
		},
		displayOptions,
	},
	{
		displayName: 'Crawler Type',
		name: 'crawlerType',
		description:
			'How pages are loaded. Basic is fast and cheap but does not run JavaScript. Browser renders JavaScript and costs more per page.',
		default: 'basic',
		type: 'options',
		options: CRAWLER_TYPES,
		displayOptions,
	},
	{
		displayName: 'Max Results',
		name: MAX_PAGES.parameter,
		description: 'Maximum number of pages to return. Each page loaded is charged.',
		default: maxPagesDefault,
		type: 'number',
		typeOptions: {
			minValue: MAX_PAGES.min,
		},
		displayOptions,
	},
	{
		displayName: 'Max Crawl Depth',
		name: MAX_DEPTH.parameter,
		description:
			'How many links to follow away from the start URLs. 0 crawls only the start URLs, 1 adds the pages they link to.',
		default: maxDepthDefault,
		type: 'number',
		typeOptions: {
			minValue: MAX_DEPTH.min,
		},
		displayOptions,
	},
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add Option',
		description: 'Patterns that widen or narrow which links are crawled',
		default: {},
		displayOptions,
		options: [
			{
				displayName: 'Exclude URL Patterns',
				name: 'excludeUrlGlobs',
				type: 'string',
				default: '',
				description:
					'Skip links matching these glob patterns, one per line, e.g. "https://example.com/blog/**". Start URLs are always crawled.',
				typeOptions: {
					rows: 3,
				},
			},
			{
				displayName: 'Include URL Patterns',
				name: 'includeUrlGlobs',
				type: 'string',
				default: '',
				description:
					'Also crawl links matching these glob patterns, one per line, e.g. "https://example.com/docs/**". By default only pages under the start URL paths are crawled.',
				typeOptions: {
					rows: 3,
				},
			},
		],
	},
];
