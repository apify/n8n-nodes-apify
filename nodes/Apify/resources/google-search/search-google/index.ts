import { INodePropertyOptions } from 'n8n-workflow';

import { properties as rawProperties } from './properties';
import { runHooks } from './hooks';

// The value is in n8n's Gateway credits allowlist: never rename it.
export const name = 'Search Google';

const rawOption: INodePropertyOptions = {
	name: 'Search Google',
	value: 'Search Google',
	action: 'Search Google',
	description:
		'Searches Google and returns one item per results page with its organic results, related queries and people also ask. Each results page (about 10 results) is charged; AI answers, ads and lead enrichment are never included.',
};

const { properties, option } = runHooks(rawOption, rawProperties);

export { option, properties };
