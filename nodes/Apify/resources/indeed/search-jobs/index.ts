import { INodePropertyOptions } from 'n8n-workflow';

import { properties as rawProperties } from './properties';
import { runHooks } from './hooks';

// The value is in n8n's Gateway credits allowlist: never rename it.
export const name = 'Search jobs';

const rawOption: INodePropertyOptions = {
	name: 'Search Jobs',
	value: 'Search jobs',
	action: 'Search Indeed jobs',
	description:
		'Searches Indeed and returns one item per job listing with its title, company, location, salary and description. Each listing is charged; company details are included at no extra cost.',
};

const { properties, option } = runHooks(rawOption, rawProperties);

export { option, properties };
