import { INodeProperties } from 'n8n-workflow';
import { ADS_PER_URL } from './spec';

// A plain identifier: n8n's lint can't read a member expression as a default.
const adsPerUrlDefault = ADS_PER_URL.default;

const displayOptions = {
	show: {
		resource: ['Facebook'],
		operation: ['Search ad library'],
	},
};

export const properties: INodeProperties[] = [
	{
		displayName: 'Ad Library or Page URLs',
		name: 'adUrls',
		required: true,
		description:
			'Meta Ad Library URLs or Facebook page URLs, one per line, e.g. "https://www.facebook.com/SHEINOFFICIAL"',
		default: '',
		placeholder: 'https://www.facebook.com/SHEINOFFICIAL',
		type: 'string',
		typeOptions: {
			rows: 3,
		},
		displayOptions,
	},
	{
		displayName: 'Ads per URL',
		name: ADS_PER_URL.parameter,
		description: 'Maximum number of ads to return for each URL. Each ad is charged.',
		default: adsPerUrlDefault,
		type: 'number',
		typeOptions: {
			minValue: ADS_PER_URL.min,
		},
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
				displayName: 'Active Status',
				name: 'activeStatus',
				type: 'options',
				default: 'all',
				description:
					'Which ads to return. Filters already set in an Ad Library URL take priority over this.',
				options: [
					{ name: 'Active', value: 'active' },
					{ name: 'Active and Inactive', value: 'all' },
					{ name: 'Inactive', value: 'inactive' },
				],
			},
			{
				displayName: 'Ads Newer Than',
				name: 'newerThan',
				type: 'string',
				default: '',
				placeholder: '2024-01-01',
				description: 'Return only ads newer than this date, e.g. "2024-01-01" or "3 months"',
			},
			{
				displayName: 'Ads Older Than',
				name: 'olderThan',
				type: 'string',
				default: '',
				placeholder: '2024-12-31',
				description: 'Return only ads older than this date, e.g. "2024-12-31" or "1 month"',
			},
		],
	},
];
