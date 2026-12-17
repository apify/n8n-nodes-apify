import { INodePropertyOptions } from 'n8n-workflow';

import { properties as rawProperties } from './properties';
import { runHooks } from './hooks';

// The value is in n8n's Gateway credits allowlist: never rename it.
export const name = 'Get comments';

const rawOption: INodePropertyOptions = {
	name: 'Get Comments',
	value: 'Get comments',
	action: 'Get Instagram comments',
	description:
		'Returns one item per comment on Instagram posts or reels, with text, author and likes. Each comment is charged; replies cost the same as comments.',
};

const { properties, option } = runHooks(rawOption, rawProperties);

export { option, properties };
