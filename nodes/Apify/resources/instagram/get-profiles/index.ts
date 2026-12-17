import { INodePropertyOptions } from 'n8n-workflow';

import { properties as rawProperties } from './properties';
import { runHooks } from './hooks';

// The value is in n8n's Gateway credits allowlist: never rename it.
export const name = 'Get profiles';

const rawOption: INodePropertyOptions = {
	name: 'Get Profiles',
	value: 'Get profiles',
	action: 'Get Instagram profiles',
	description:
		'Returns one item per Instagram profile with its bio, follower counts and latest posts. Each profile is charged; account details cost extra.',
};

const { properties, option } = runHooks(rawOption, rawProperties);

export { option, properties };
