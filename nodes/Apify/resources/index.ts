import { INodeProperties } from 'n8n-workflow';

import { aggregateNodeMethods } from '../helpers/methods';
import { runHooks } from './hooks';

import * as actors from './actors';
import * as actorTasks from './actor-tasks';
import * as actorRuns from './actor-runs';
import * as datasets from './datasets';
import * as googleMaps from './google-maps';
import * as indeed from './indeed';
import * as keyValueStores from './key-value-stores';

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
				// n8n's lint requires a singular name; the value stays 'Google Maps'
				name: 'Google Maps Place',
				value: 'Google Maps',
			},
			{
				// n8n's lint requires a singular name; the value stays 'Indeed'
				name: 'Indeed Job',
				value: 'Indeed',
			},
			{
				name: 'Key-Value Store',
				value: 'Key-Value Stores',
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
	...googleMaps.properties,
	...indeed.properties,
	...keyValueStores.properties,
];

const { properties, methods: selfMethods } = runHooks(rawProperties);

const methods = aggregateNodeMethods([
	selfMethods,
	actors.methods,
	actorTasks.methods,
	actorRuns.methods,
	datasets.methods,
	googleMaps.methods,
	indeed.methods,
	keyValueStores.methods,
]);

export { properties, methods };
