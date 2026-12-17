import { INodePropertyOptions } from 'n8n-workflow';

import { properties as rawProperties } from './properties';
import { runHooks } from './hooks';

// The value is in n8n's Gateway credits allowlist: never rename it.
export const name = 'Search hashtag';

const rawOption: INodePropertyOptions = {
	name: 'Search Hashtag',
	value: 'Search hashtag',
	action: 'Search Instagram hashtags',
	description:
		'Searches Instagram by hashtag or keyword and returns one item per post or reel found. Each result is charged.',
};

const { properties, option } = runHooks(rawOption, rawProperties);

export { option, properties };
