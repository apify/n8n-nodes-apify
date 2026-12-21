import { INodePropertyOptions } from 'n8n-workflow';

import { properties as rawProperties } from './properties';
import { runHooks } from './hooks';

// The value is in n8n's Gateway credits allowlist: never rename it.
export const name = 'Get place reviews';

const rawOption: INodePropertyOptions = {
	name: 'Get Place Reviews',
	value: 'Get place reviews',
	action: 'Get Google Maps place reviews',
	description:
		'Returns one item per review of the given Google Maps places, with its text, rating, date and owner response. Each review is charged.',
};

const { properties, option } = runHooks(rawOption, rawProperties);

export { option, properties };
