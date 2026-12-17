import { IExecuteFunctions, INodeExecutionData, NodeOperationError } from 'n8n-workflow';

import { name as websitesResourceName } from './index';
import { name as crawlWebsiteOperationName } from './crawl-website';
import { name as getPageContentOperationName } from './get-page-content';
import { crawlWebsite } from './crawl-website/execute';
import { getPageContent } from './get-page-content/execute';

export async function websitesRouter(
	this: IExecuteFunctions,
	i: number,
): Promise<INodeExecutionData | INodeExecutionData[]> {
	const resource = this.getNodeParameter('resource', i);
	const operation = this.getNodeParameter('operation', i);

	if (resource !== websitesResourceName) {
		throw new NodeOperationError(
			this.getNode(),
			`Resource ${resource} is not valid for ${websitesResourceName}. Please use correct resource.`,
		);
	}

	switch (operation) {
		case crawlWebsiteOperationName:
			return await crawlWebsite.call(this, i);
		case getPageContentOperationName:
			return await getPageContent.call(this, i);

		default:
			throw new NodeOperationError(
				this.getNode(),
				`Operation ${operation} not found. Please use correct operation.`,
			);
	}
}
