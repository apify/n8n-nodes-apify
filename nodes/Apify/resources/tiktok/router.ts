import { IExecuteFunctions, INodeExecutionData, NodeOperationError } from 'n8n-workflow';

import { name as tiktokResourceName } from './index';
import { name as getHashtagVideosOperationName } from './get-hashtag-videos';
import { name as getProfileVideosOperationName } from './get-profile-videos';
import { getHashtagVideos } from './get-hashtag-videos/execute';
import { getProfileVideos } from './get-profile-videos/execute';

export async function tiktokRouter(
	this: IExecuteFunctions,
	i: number,
): Promise<INodeExecutionData | INodeExecutionData[]> {
	const resource = this.getNodeParameter('resource', i);
	const operation = this.getNodeParameter('operation', i);

	if (resource !== tiktokResourceName) {
		throw new NodeOperationError(
			this.getNode(),
			`Resource ${resource} is not valid for ${tiktokResourceName}. Please use correct resource.`,
		);
	}

	switch (operation) {
		case getHashtagVideosOperationName:
			return await getHashtagVideos.call(this, i);
		case getProfileVideosOperationName:
			return await getProfileVideos.call(this, i);

		default:
			throw new NodeOperationError(
				this.getNode(),
				`Operation ${operation} not found. Please use correct operation.`,
			);
	}
}
