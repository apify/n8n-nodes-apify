import { INodeProperties, INodePropertyOptions } from 'n8n-workflow';
import { runHooks } from './hooks';

import * as getHashtagVideos from './get-hashtag-videos';
import * as getProfileVideos from './get-profile-videos';

// The value is in n8n's Gateway credits allowlist: never rename it.
export const name = 'TikTok';

const operations: INodePropertyOptions[] = [getHashtagVideos.option, getProfileVideos.option];

const operationSelect: INodeProperties = {
	displayName: 'Operation',
	name: 'operation',
	type: 'options',
	noDataExpression: true,
	displayOptions: {
		show: {
			resource: ['TikTok'],
		},
	},
	default: '',
};

// overwrite the options of the operationSelect
operationSelect.options = operations;

// set the default operation
operationSelect.default = operations.length > 0 ? operations[0].value : '';

export const rawProperties: INodeProperties[] = [
	operationSelect,
	...getHashtagVideos.properties,
	...getProfileVideos.properties,
];

const { properties, methods } = runHooks(rawProperties);

export { properties, methods };
