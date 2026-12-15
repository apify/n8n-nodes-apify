import { INodeProperties } from 'n8n-workflow';
import { REVIEWS_PER_PLACE } from './spec';

// A plain identifier: n8n's lint can't read a member expression as a default.
const reviewsPerPlaceDefault = REVIEWS_PER_PLACE.default;

const displayOptions = {
	show: {
		resource: ['Google Maps'],
		operation: ['Get place reviews'],
	},
};

export const properties: INodeProperties[] = [
	{
		displayName: 'Place URLs',
		name: 'placeUrls',
		description:
			'Google Maps place URLs, one per line, e.g. "https://www.google.com/maps/place/...". Enter place URLs, place IDs, or both.',
		default: '',
		placeholder: 'https://www.google.com/maps/place/...',
		type: 'string',
		typeOptions: {
			rows: 3,
		},
		displayOptions,
	},
	{
		displayName: 'Place IDs',
		name: 'placeIds',
		description:
			'Google place IDs, one per line, e.g. "ChIJreV9aqYWdkgROM_boL6YbwA". Enter place URLs, place IDs, or both.',
		default: '',
		type: 'string',
		typeOptions: {
			rows: 3,
		},
		displayOptions,
	},
	{
		displayName: 'Reviews per Place',
		name: REVIEWS_PER_PLACE.parameter,
		description: 'Maximum number of reviews to return for each place. Each review is charged.',
		default: reviewsPerPlaceDefault,
		type: 'number',
		typeOptions: {
			minValue: REVIEWS_PER_PLACE.min,
		},
		displayOptions,
	},
	{
		displayName: 'Language',
		name: 'language',
		description: 'Language code for the reviews, e.g. "en" or "de"',
		default: 'en',
		type: 'string',
		displayOptions,
	},
	{
		displayName: 'Include Reviewer Personal Data',
		name: 'personalData',
		description:
			"Whether to include each reviewer's name, ID, profile URL and photo. Only turn this on if you have a legal basis to process personal data.",
		default: false,
		type: 'boolean',
		displayOptions,
	},
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions,
		options: [
			{
				displayName: 'Newer Than',
				name: 'newerThan',
				type: 'string',
				default: '',
				placeholder: '2024-01-01',
				description:
					'Return only reviews newer than this date, e.g. "2024-01-01" or "3 months". Sorts reviews by newest.',
			},
			{
				displayName: 'Reviews Origin',
				name: 'origin',
				type: 'options',
				default: 'all',
				description: 'Whether to return reviews from all sources or only from Google',
				options: [
					{ name: 'All Sources', value: 'all' },
					{ name: 'Google Only', value: 'google' },
				],
			},
			{
				displayName: 'Sort By',
				name: 'sort',
				type: 'options',
				default: 'newest',
				description: 'Order in which reviews are returned',
				options: [
					{ name: 'Highest Rating', value: 'highestRanking' },
					{ name: 'Lowest Rating', value: 'lowestRanking' },
					{ name: 'Most Relevant', value: 'mostRelevant' },
					{ name: 'Newest', value: 'newest' },
				],
			},
		],
	},
];
