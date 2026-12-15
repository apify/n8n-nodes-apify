import { INodeProperties, INodePropertyOptions } from 'n8n-workflow';
import { runHooks } from './hooks';

import * as searchPlaces from './search-places';
import * as getPlaceReviews from './get-place-reviews';

// The value is in n8n's Gateway credits allowlist: never rename it.
export const name = 'Google Maps';

const operations: INodePropertyOptions[] = [searchPlaces.option, getPlaceReviews.option];

const operationSelect: INodeProperties = {
	displayName: 'Operation',
	name: 'operation',
	type: 'options',
	noDataExpression: true,
	displayOptions: {
		show: {
			resource: ['Google Maps'],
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
	...searchPlaces.properties,
	...getPlaceReviews.properties,
];

const { properties, methods } = runHooks(rawProperties);

export { properties, methods };
