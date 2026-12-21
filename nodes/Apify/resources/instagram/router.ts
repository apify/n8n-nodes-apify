import { IExecuteFunctions, INodeExecutionData, NodeOperationError } from 'n8n-workflow';

import { name as instagramResourceName } from './index';
import { name as getProfilesOperationName } from './get-profiles';
import { name as searchHashtagOperationName } from './search-hashtag';
import { name as getPostsOperationName } from './get-posts';
import { name as getReelsOperationName } from './get-reels';
import { name as getCommentsOperationName } from './get-comments';
import { getProfiles } from './get-profiles/execute';
import { searchHashtag } from './search-hashtag/execute';
import { getPosts } from './get-posts/execute';
import { getReels } from './get-reels/execute';
import { getComments } from './get-comments/execute';

export async function instagramRouter(
	this: IExecuteFunctions,
	i: number,
): Promise<INodeExecutionData | INodeExecutionData[]> {
	const resource = this.getNodeParameter('resource', i);
	const operation = this.getNodeParameter('operation', i);

	if (resource !== instagramResourceName) {
		throw new NodeOperationError(
			this.getNode(),
			`Resource ${resource} is not valid for ${instagramResourceName}. Please use correct resource.`,
		);
	}

	switch (operation) {
		case getProfilesOperationName:
			return await getProfiles.call(this, i);
		case searchHashtagOperationName:
			return await searchHashtag.call(this, i);
		case getPostsOperationName:
			return await getPosts.call(this, i);
		case getReelsOperationName:
			return await getReels.call(this, i);
		case getCommentsOperationName:
			return await getComments.call(this, i);

		default:
			throw new NodeOperationError(
				this.getNode(),
				`Operation ${operation} not found. Please use correct operation.`,
			);
	}
}
