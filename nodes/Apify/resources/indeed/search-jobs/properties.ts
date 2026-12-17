import { INodeProperties } from 'n8n-workflow';
import { JOBS } from './spec';

// Plain identifier: n8n's lint can't read a member expression as a default.
const jobsDefault = JOBS.default;

const displayOptions = {
	show: {
		resource: ['Indeed'],
		operation: ['Search jobs'],
	},
};

export const properties: INodeProperties[] = [
	{
		displayName: 'Job Title or Keywords',
		name: 'position',
		description:
			'What to search for on Indeed, e.g. "web developer". Leave empty only if you add start URLs under Options.',
		default: '',
		placeholder: 'web developer',
		type: 'string',
		displayOptions,
	},
	{
		displayName: 'Location',
		name: 'location',
		description: 'City, zip code or area to search in, e.g. "San Francisco"',
		default: '',
		type: 'string',
		displayOptions,
	},
	{
		displayName: 'Country',
		name: 'country',
		description: 'Two-letter code of the Indeed country site to search, e.g. "US" or "GB"',
		default: 'US',
		type: 'string',
		displayOptions,
	},
	{
		displayName: 'Number of Jobs',
		name: JOBS.parameter,
		description:
			'Maximum number of job listings to return. It applies separately to the keyword search and to each start URL, so the total can be higher. Each listing is charged.',
		default: jobsDefault,
		type: 'number',
		typeOptions: {
			minValue: JOBS.min,
		},
		displayOptions,
	},
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add Option',
		description: 'Extra inputs for the search. None of them cost extra.',
		default: {},
		displayOptions,
		options: [
			{
				displayName: 'Include Company Details',
				name: 'companyDetails',
				type: 'boolean',
				default: false,
				description:
					'Whether to add the company description, website, logo, size and rating to each job. No extra cost.',
			},
			{
				displayName: 'Start URLs',
				name: 'startUrls',
				type: 'string',
				default: '',
				description:
					'Indeed URLs to scrape, one per line: a search URL (use it for Indeed filters such as date posted, salary and job type), a company jobs page like https://www.indeed.com/cmp/Google/jobs, or a single job URL. Each URL returns up to Number of Jobs listings.',
				typeOptions: {
					rows: 3,
				},
			},
		],
	},
];
