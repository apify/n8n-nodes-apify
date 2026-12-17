import { INodeProperties, INodePropertyOptions } from 'n8n-workflow';
import { runHooks } from './hooks';

import * as crawlWebsite from './crawl-website';
import * as getPageContent from './get-page-content';

// The value is in n8n's Gateway credits allowlist: never rename it.
export const name = 'Websites';

const operations: INodePropertyOptions[] = [crawlWebsite.option, getPageContent.option];

const operationSelect: INodeProperties = {
	displayName: 'Operation',
	name: 'operation',
	type: 'options',
	noDataExpression: true,
	displayOptions: {
		show: {
			resource: ['Websites'],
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
	...crawlWebsite.properties,
	...getPageContent.properties,
];

const { properties, methods } = runHooks(rawProperties);

export { properties, methods };
