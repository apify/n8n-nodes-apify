import { INodeProperties, INodePropertyOptions } from 'n8n-workflow';
import { runHooks } from './hooks';

import * as getProfiles from './get-profiles';
import * as searchHashtag from './search-hashtag';
import * as getPosts from './get-posts';
import * as getReels from './get-reels';
import * as getComments from './get-comments';

// The value is in n8n's Gateway credits allowlist: never rename it.
export const name = 'Instagram';

const operations: INodePropertyOptions[] = [
	getProfiles.option,
	searchHashtag.option,
	getPosts.option,
	getReels.option,
	getComments.option,
];

const operationSelect: INodeProperties = {
	displayName: 'Operation',
	name: 'operation',
	type: 'options',
	noDataExpression: true,
	displayOptions: {
		show: {
			resource: ['Instagram'],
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
	...getProfiles.properties,
	...searchHashtag.properties,
	...getPosts.properties,
	...getReels.properties,
	...getComments.properties,
];

const { properties, methods } = runHooks(rawProperties);

export { properties, methods };
