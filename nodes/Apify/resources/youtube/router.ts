import { IExecuteFunctions, INodeExecutionData, NodeOperationError } from 'n8n-workflow';

import { name as youtubeResourceName } from './index';
import { name as searchVideosOperationName } from './search-videos';
import { searchVideos } from './search-videos/execute';

export async function youtubeRouter(
	this: IExecuteFunctions,
	i: number,
): Promise<INodeExecutionData | INodeExecutionData[]> {
	const resource = this.getNodeParameter('resource', i);
	const operation = this.getNodeParameter('operation', i);

	if (resource !== youtubeResourceName) {
		throw new NodeOperationError(
			this.getNode(),
			`Resource ${resource} is not valid for ${youtubeResourceName}. Please use correct resource.`,
		);
	}

	switch (operation) {
		case searchVideosOperationName:
			return await searchVideos.call(this, i);

		default:
			throw new NodeOperationError(
				this.getNode(),
				`Operation ${operation} not found. Please use correct operation.`,
			);
	}
}
