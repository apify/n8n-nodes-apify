import { INodePropertyOptions } from 'n8n-workflow';

import { properties as rawProperties } from './properties';
import { runHooks } from './hooks';

// The value is in n8n's Gateway credits allowlist: never rename it.
export const name = 'Search ad library';

const rawOption: INodePropertyOptions = {
	name: 'Search Ad Library',
	value: 'Search ad library',
	action: 'Search the Facebook ad library',
	description:
		'Returns one item per ad from the Meta Ad Library, with its status, dates, text and media. Each ad is charged.',
};

const { properties, option } = runHooks(rawOption, rawProperties);

export { option, properties };
