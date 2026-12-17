import { INodeProperties, INodePropertyOptions } from 'n8n-workflow';
import { runHooks } from './hooks';

import * as searchGoogle from './search-google';

// The value is in n8n's Gateway credits allowlist: never rename it.
export const name = 'Google Search';

const operations: INodePropertyOptions[] = [searchGoogle.option];

const operationSelect: INodeProperties = {
	displayName: 'Operation',
	name: 'operation',
	type: 'options',
	noDataExpression: true,
	displayOptions: {
		show: {
			resource: ['Google Search'],
		},
	},
	default: '',
};

// overwrite the options of the operationSelect
operationSelect.options = operations;

// set the default operation
operationSelect.default = operations.length > 0 ? operations[0].value : '';

export const rawProperties: INodeProperties[] = [operationSelect, ...searchGoogle.properties];

const { properties, methods } = runHooks(rawProperties);

export { properties, methods };
