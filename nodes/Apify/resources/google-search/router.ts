import { IExecuteFunctions, INodeExecutionData, NodeOperationError } from 'n8n-workflow';

import { name as googleSearchResourceName } from './index';
import { name as searchGoogleOperationName } from './search-google';
import { searchGoogle } from './search-google/execute';

export async function googleSearchRouter(
	this: IExecuteFunctions,
	i: number,
): Promise<INodeExecutionData | INodeExecutionData[]> {
	const resource = this.getNodeParameter('resource', i);
	const operation = this.getNodeParameter('operation', i);

	if (resource !== googleSearchResourceName) {
		throw new NodeOperationError(
			this.getNode(),
			`Resource ${resource} is not valid for ${googleSearchResourceName}. Please use correct resource.`,
		);
	}

	switch (operation) {
		case searchGoogleOperationName:
			return await searchGoogle.call(this, i);

		default:
			throw new NodeOperationError(
				this.getNode(),
				`Operation ${operation} not found. Please use correct operation.`,
			);
	}
}
