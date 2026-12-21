import { INodePropertyOptions } from 'n8n-workflow';

import { properties as rawProperties } from './properties';
import { runHooks } from './hooks';

// The value is in n8n's Gateway credits allowlist: never rename it.
export const name = 'Get posts';

const rawOption: INodePropertyOptions = {
	name: 'Get Posts',
	value: 'Get posts',
	action: 'Get Instagram posts',
	description:
		'Returns one item per post from Instagram profiles, or from specific post URLs, with caption, likes and comment counts. Each post is charged; detailed data costs extra.',
};

const { properties, option } = runHooks(rawOption, rawProperties);

export { option, properties };
