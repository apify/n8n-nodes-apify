import { IExecuteFunctions, INodeExecutionData, NodeOperationError } from 'n8n-workflow';

import { name as googleMapsResourceName } from './index';
import { name as searchPlacesOperationName } from './search-places';
import { name as getPlaceReviewsOperationName } from './get-place-reviews';
import { searchPlaces } from './search-places/execute';
import { getPlaceReviews } from './get-place-reviews/execute';

export async function googleMapsRouter(
	this: IExecuteFunctions,
	i: number,
): Promise<INodeExecutionData | INodeExecutionData[]> {
	const resource = this.getNodeParameter('resource', i);
	const operation = this.getNodeParameter('operation', i);

	if (resource !== googleMapsResourceName) {
		throw new NodeOperationError(
			this.getNode(),
			`Resource ${resource} is not valid for ${googleMapsResourceName}. Please use correct resource.`,
		);
	}

	switch (operation) {
		case searchPlacesOperationName:
			return await searchPlaces.call(this, i);
		case getPlaceReviewsOperationName:
			return await getPlaceReviews.call(this, i);

		default:
			throw new NodeOperationError(
				this.getNode(),
				`Operation ${operation} not found. Please use correct operation.`,
			);
	}
}
