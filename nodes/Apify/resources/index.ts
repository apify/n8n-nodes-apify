import { INodeProperties } from 'n8n-workflow';

import { aggregateNodeMethods } from '../helpers/methods';
import { runHooks } from './hooks';

import * as actors from './actors';
import * as actorTasks from './actor-tasks';
import * as actorRuns from './actor-runs';
import * as datasets from './datasets';
import * as facebook from './facebook';
import * as googleMaps from './google-maps';
import * as instagram from './instagram';
import * as googleSearch from './google-search';
import * as indeed from './indeed';
import * as keyValueStores from './key-value-stores';
import * as tiktok from './tiktok';
import * as youtube from './youtube';
import * as websites from './websites';

const authenticationProperties: INodeProperties[] = [];

const resourceSelect: INodeProperties[] = [
	{
		displayName: 'Resource',
		name: 'resource',
		type: 'options',
		noDataExpression: true,
		options: [
			{
				name: 'Actor',
				value: 'Actors',
			},
			{
				name: 'Actor Run',
				value: 'Actor runs',
			},
			{
				name: 'Actor Task',
				value: 'Actor tasks',
			},
			{
				name: 'Dataset',
				value: 'Datasets',
			},
			{
				name: 'Facebook',
				value: 'Facebook',
			},
			{
				// n8n's lint requires a singular name; the value stays 'Google Maps'
				name: 'Google Maps Place',
				value: 'Google Maps',
			},
			{
				name: 'Google Search',
				value: 'Google Search',
			},
			{
				// n8n's lint requires a singular name; the value stays 'Indeed'
				name: 'Indeed Job',
				value: 'Indeed',
			},
			{
				name: 'Instagram',
				value: 'Instagram',
			},
			{
				name: 'Key-Value Store',
				value: 'Key-Value Stores',
			},
			{
				// n8n's lint requires a singular name; the value stays 'TikTok'
				name: 'TikTok Video',
				value: 'TikTok',
			},
			{
				// n8n's lint requires a singular name; the value stays 'Websites'
				name: 'Website',
				value: 'Websites',
			},
			{
				// n8n's lint requires a singular name; the value stays 'YouTube'
				name: 'YouTube Video',
				value: 'YouTube',
			},
		],
		default: 'Actors',
	},
];

const rawProperties: INodeProperties[] = [
	...authenticationProperties,
	...resourceSelect,
	...actors.properties,
	...actorTasks.properties,
	...actorRuns.properties,
	...datasets.properties,
	...facebook.properties,
	...googleMaps.properties,
	...instagram.properties,
	...googleSearch.properties,
	...indeed.properties,
	...keyValueStores.properties,
	...tiktok.properties,
	...youtube.properties,
	...websites.properties,
];

const { properties, methods: selfMethods } = runHooks(rawProperties);

const methods = aggregateNodeMethods([
	selfMethods,
	actors.methods,
	actorTasks.methods,
	actorRuns.methods,
	datasets.methods,
	facebook.methods,
	googleMaps.methods,
	instagram.methods,
	googleSearch.methods,
	indeed.methods,
	keyValueStores.methods,
	tiktok.methods,
	youtube.methods,
	websites.methods,
]);

export { properties, methods };
