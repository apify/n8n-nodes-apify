import { INodePropertyOptions } from 'n8n-workflow';

import { properties as rawProperties } from './properties';
import { runHooks } from './hooks';

// The value is in n8n's Gateway credits allowlist: never rename it.
export const name = 'Search places';

const rawOption: INodePropertyOptions = {
	name: 'Search Places',
	value: 'Search places',
	action: 'Search Google Maps places',
	description:
		'Searches Google Maps and returns one item per place with its name, address, rating, contact details and optional reviews. Each place is charged; filters and reviews cost extra.',
};

const { properties, option } = runHooks(rawOption, rawProperties);

export { option, properties };
