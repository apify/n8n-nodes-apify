import { INodePropertyOptions } from 'n8n-workflow';

import { properties as rawProperties } from './properties';
import { runHooks } from './hooks';

// The value is in n8n's Gateway credits allowlist: never rename it.
export const name = 'Get profile videos';

const rawOption: INodePropertyOptions = {
	name: 'Get Profile Videos',
	value: 'Get profile videos',
	action: 'Get TikTok videos from profiles',
	description:
		'Returns one item per video posted by the given TikTok profiles, with its text, stats and links. Each video is charged; date filters and AI transcription cost extra.',
};

const { properties, option } = runHooks(rawOption, rawProperties);

export { option, properties };
