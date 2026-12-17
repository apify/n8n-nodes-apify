import { INodeProperties } from 'n8n-workflow';
import { PROFILES } from './spec';

// Plain identifiers: n8n's lint can't read a member expression as a default.
const profilesDefault = PROFILES.default;

const displayOptions = {
	show: {
		resource: ['Instagram'],
		operation: ['Get profiles'],
	},
};

export const properties: INodeProperties[] = [
	{
		displayName: 'Usernames',
		name: 'usernames',
		required: true,
		description:
			'Instagram usernames to look up, one per line, e.g. "natgeo". User IDs also work. Each profile is charged.',
		default: '',
		placeholder: 'natgeo',
		type: 'string',
		typeOptions: {
			rows: 3,
		},
		displayOptions,
	},
	{
		displayName: 'Maximum Profiles',
		name: PROFILES.parameter,
		description: 'Maximum number of profiles to return. Only the first usernames listed are used.',
		default: profilesDefault,
		type: 'number',
		typeOptions: {
			minValue: PROFILES.min,
		},
		displayOptions,
	},
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add Option',
		description: 'Extra data to include with each profile',
		default: {},
		displayOptions,
		options: [
			{
				displayName: 'Include Account Details',
				name: 'includeAccountDetails',
				type: 'boolean',
				default: false,
				description:
					'Whether to add the country and date the account joined. Costs extra per profile. The country only appears if the owner filled it in.',
			},
		],
	},
];
