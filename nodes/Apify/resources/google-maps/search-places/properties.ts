import { INodeProperties } from 'n8n-workflow';
import { PLACES, REVIEWS_PER_PLACE } from './spec';

// Plain identifiers: n8n's lint can't read a member expression as a default.
const placesDefault = PLACES.default;
const reviewsPerPlaceDefault = REVIEWS_PER_PLACE.default;

const displayOptions = {
	show: {
		resource: ['Google Maps'],
		operation: ['Search places'],
	},
};

export const properties: INodeProperties[] = [
	{
		displayName: 'Search Terms',
		name: 'searchTerms',
		required: true,
		description:
			'What to search for on Google Maps, one search term per line, e.g. "coffee shop". Each term is searched separately.',
		default: '',
		placeholder: 'coffee shop',
		type: 'string',
		typeOptions: {
			rows: 3,
		},
		displayOptions,
	},
	{
		displayName: 'Location',
		name: 'location',
		description: 'Where to search, e.g. "Prague, Czechia" or "New York, USA"',
		default: '',
		type: 'string',
		displayOptions,
	},
	{
		displayName: 'Number of Places',
		name: PLACES.parameter,
		description: 'Maximum number of places to return for each search term. Each place is charged.',
		default: placesDefault,
		type: 'number',
		typeOptions: {
			minValue: PLACES.min,
		},
		displayOptions,
	},
	{
		displayName: 'Reviews per Place',
		name: REVIEWS_PER_PLACE.parameter,
		description:
			'Number of reviews to include with each place. Leave at 0 for no reviews. Each review costs extra.',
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
		description: 'Language code for the results, e.g. "en" or "de"',
		default: 'en',
		type: 'string',
		displayOptions,
	},
	{
		displayName: 'Search Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		description: 'Filters for the places returned. Each filter turned on costs extra per place.',
		default: {},
		displayOptions,
		options: [
			{
				displayName: 'Exact Name Match',
				name: 'exactNameMatch',
				type: 'boolean',
				default: false,
				description: 'Whether to return only places whose name exactly matches the search term',
			},
			{
				displayName: 'Minimum Star Rating',
				name: 'minimumStars',
				type: 'options',
				default: 'four',
				description: 'Return only places rated at least this many stars',
				options: [
					{ name: '2 Stars', value: 'two' },
					{ name: '2.5 Stars', value: 'twoAndHalf' },
					{ name: '3 Stars', value: 'three' },
					{ name: '3.5 Stars', value: 'threeAndHalf' },
					{ name: '4 Stars', value: 'four' },
					{ name: '4.5 Stars', value: 'fourAndHalf' },
				],
			},
			{
				displayName: 'Place Categories',
				name: 'categories',
				type: 'string',
				default: '',
				description:
					'Return only places in these Google Maps categories, one per line, e.g. "coffee shop" or "restaurant". Not case-sensitive.',
				typeOptions: {
					rows: 3,
				},
			},
			{
				displayName: 'Skip Closed Places',
				name: 'skipClosedPlaces',
				type: 'boolean',
				default: false,
				description: 'Whether to leave out places that are temporarily or permanently closed',
			},
			{
				displayName: 'Website',
				name: 'website',
				type: 'options',
				default: 'withWebsite',
				description: 'Return only places with a website, or only places without one',
				options: [
					{ name: 'With Website', value: 'withWebsite' },
					{ name: 'Without Website', value: 'withoutWebsite' },
				],
			},
		],
	},
];
