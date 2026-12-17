import { INodeProperties, INodePropertyOptions } from 'n8n-workflow';
import { runHooks } from './hooks';

import * as getPagePosts from './get-page-posts';
import * as searchAdLibrary from './search-ad-library';

// The value is in n8n's Gateway credits allowlist: never rename it.
export const name = 'Facebook';

const operations: INodePropertyOptions[] = [getPagePosts.option, searchAdLibrary.option];

const operationSelect: INodeProperties = {
	displayName: 'Operation',
	name: 'operation',
	type: 'options',
	noDataExpression: true,
	displayOptions: {
		show: {
			resource: ['Facebook'],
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
	...getPagePosts.properties,
	...searchAdLibrary.properties,
];

const { properties, methods } = runHooks(rawProperties);

export { properties, methods };
