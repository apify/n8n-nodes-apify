import { INodePropertyOptions } from 'n8n-workflow';

import { properties as rawProperties } from './properties';
import { runHooks } from './hooks';

// The value is in n8n's Gateway credits allowlist: never rename it.
export const name = 'Get hashtag videos';

const rawOption: INodePropertyOptions = {
	name: 'Get Hashtag Videos',
	value: 'Get hashtag videos',
	action: 'Get TikTok videos for hashtags',
	description:
		'Returns one item per TikTok video posted under the given hashtags, with its text, author, stats and links. Each video is charged; AI transcription costs extra.',
};

const { properties, option } = runHooks(rawOption, rawProperties);

export { option, properties };
