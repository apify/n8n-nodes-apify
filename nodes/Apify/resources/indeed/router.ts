import { IExecuteFunctions, INodeExecutionData, NodeOperationError } from 'n8n-workflow';

import { name as indeedResourceName } from './index';
import { name as searchJobsOperationName } from './search-jobs';
import { searchJobs } from './search-jobs/execute';

export async function indeedRouter(
	this: IExecuteFunctions,
	i: number,
): Promise<INodeExecutionData | INodeExecutionData[]> {
	const resource = this.getNodeParameter('resource', i);
	const operation = this.getNodeParameter('operation', i);

	if (resource !== indeedResourceName) {
		throw new NodeOperationError(
			this.getNode(),
			`Resource ${resource} is not valid for ${indeedResourceName}. Please use correct resource.`,
		);
	}

	switch (operation) {
		case searchJobsOperationName:
			return await searchJobs.call(this, i);

		default:
			throw new NodeOperationError(
				this.getNode(),
				`Operation ${operation} not found. Please use correct operation.`,
			);
	}
}
