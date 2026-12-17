import { INodeProperties } from 'n8n-workflow';
import { PAGES } from './spec';

// Plain identifiers: n8n's lint can't read a member expression as a default.
const pagesDefault = PAGES.default;

const displayOptions = {
	show: {
		resource: ['Google Search'],
		operation: ['Search Google'],
	},
};

export const properties: INodeProperties[] = [
	{
		displayName: 'Search Terms',
		name: 'searchTerms',
		required: true,
		description:
			'What to search for on Google, one search term per line, e.g. "best coffee grinder". Each term is searched separately.',
		default: '',
		placeholder: 'best coffee grinder',
		type: 'string',
		typeOptions: {
			rows: 3,
		},
		displayOptions,
	},
	{
		displayName: 'Pages per Search Term',
		name: PAGES.parameter,
		description:
			'Maximum number of Google results pages to read for each search term, about 10 results each. Each page is charged.',
		default: pagesDefault,
		type: 'number',
		typeOptions: {
			minValue: PAGES.min,
		},
		displayOptions,
	},
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add Option',
		description: 'Where and in which language to search. These options cost nothing extra.',
		default: {},
		displayOptions,
		options: [
			{
				displayName: 'Country',
				name: 'country',
				type: 'string',
				default: 'us',
				description: 'Two-letter country code to search from, e.g. "us" or "de"',
			},
			{
				displayName: 'Search Language',
				name: 'searchLanguage',
				type: 'string',
				default: 'en',
				description: 'Language code to restrict the results to, e.g. "en" or "de"',
			},
		],
	},
];
