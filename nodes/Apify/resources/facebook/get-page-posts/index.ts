import { INodePropertyOptions } from 'n8n-workflow';

import { properties as rawProperties } from './properties';
import { runHooks } from './hooks';

// The value is in n8n's Gateway credits allowlist: never rename it.
export const name = 'Get page posts';

const rawOption: INodePropertyOptions = {
	name: 'Get Page Posts',
	value: 'Get page posts',
	action: 'Get Facebook page posts',
	description:
		'Returns one item per post from public Facebook pages, with its text, date, reactions, comments and shares. Each post is charged; date filters cost extra.',
};

const { properties, option } = runHooks(rawOption, rawProperties);

export { option, properties };
