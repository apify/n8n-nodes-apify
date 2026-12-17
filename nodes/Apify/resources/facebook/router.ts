import { IExecuteFunctions, INodeExecutionData, NodeOperationError } from 'n8n-workflow';

import { name as facebookResourceName } from './index';
import { name as getPagePostsOperationName } from './get-page-posts';
import { name as searchAdLibraryOperationName } from './search-ad-library';
import { getPagePosts } from './get-page-posts/execute';
import { searchAdLibrary } from './search-ad-library/execute';

export async function facebookRouter(
	this: IExecuteFunctions,
	i: number,
): Promise<INodeExecutionData | INodeExecutionData[]> {
	const resource = this.getNodeParameter('resource', i);
	const operation = this.getNodeParameter('operation', i);

	if (resource !== facebookResourceName) {
		throw new NodeOperationError(
			this.getNode(),
			`Resource ${resource} is not valid for ${facebookResourceName}. Please use correct resource.`,
		);
	}

	switch (operation) {
		case getPagePostsOperationName:
			return await getPagePosts.call(this, i);
		case searchAdLibraryOperationName:
			return await searchAdLibrary.call(this, i);

		default:
			throw new NodeOperationError(
				this.getNode(),
				`Operation ${operation} not found. Please use correct operation.`,
			);
	}
}
