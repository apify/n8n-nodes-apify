import { IExecuteFunctions, INodeExecutionData, NodeOperationError } from 'n8n-workflow';

import { name as actorRunResourceName } from './actor-runs';
import { name as actorTaskResourceName } from './actor-tasks';
import { name as actorResourceName } from './actors';
import { name as datasetResourceName } from './datasets';
import { name as facebookResourceName } from './facebook';
import { name as googleMapsResourceName } from './google-maps';
import { name as instagramResourceName } from './instagram';
import { name as googleSearchResourceName } from './google-search';
import { name as indeedResourceName } from './indeed';
import { name as keyValueStoreResourceName } from './key-value-stores';
import { name as tiktokResourceName } from './tiktok';
import { name as youtubeResourceName } from './youtube';
import { name as websitesResourceName } from './websites';
import { actorRunsRouter } from './actor-runs/router';
import { actorTasksRouter } from './actor-tasks/router';
import { actorsRouter } from './actors/router';
import { datasetsRouter } from './datasets/router';
import { facebookRouter } from './facebook/router';
import { googleMapsRouter } from './google-maps/router';
import { instagramRouter } from './instagram/router';
import { googleSearchRouter } from './google-search/router';
import { indeedRouter } from './indeed/router';
import { keyValueStoresRouter } from './key-value-stores/router';
import { tiktokRouter } from './tiktok/router';
import { youtubeRouter } from './youtube/router';
import { websitesRouter } from './websites/router';

export async function resourceRouter(
	this: IExecuteFunctions,
	i: number,
): Promise<INodeExecutionData | INodeExecutionData[]> {
	const resource = this.getNodeParameter('resource', 0);

	switch (resource) {
		case actorRunResourceName:
			return await actorRunsRouter.call(this, i);

		case actorTaskResourceName:
			return await actorTasksRouter.call(this, i);

		case actorResourceName:
			return await actorsRouter.call(this, i);

		case datasetResourceName:
			return await datasetsRouter.call(this, i);

		case facebookResourceName:
			return await facebookRouter.call(this, i);

		case googleMapsResourceName:
			return await googleMapsRouter.call(this, i);

		case instagramResourceName:
			return await instagramRouter.call(this, i);
		case googleSearchResourceName:
			return await googleSearchRouter.call(this, i);
		case indeedResourceName:
			return await indeedRouter.call(this, i);

		case keyValueStoreResourceName:
			return await keyValueStoresRouter.call(this, i);

		case tiktokResourceName:
			return await tiktokRouter.call(this, i);
		case youtubeResourceName:
			return await youtubeRouter.call(this, i);
		case websitesResourceName:
			return await websitesRouter.call(this, i);

		default:
			throw new NodeOperationError(this.getNode(), `Resource ${resource} not found`);
	}
}
