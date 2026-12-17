import { INodePropertyOptions } from 'n8n-workflow';

import { properties as rawProperties } from './properties';
import { runHooks } from './hooks';

// The value is in n8n's Gateway credits allowlist: never rename it.
export const name = 'Get reels';

const rawOption: INodePropertyOptions = {
	name: 'Get Reels',
	value: 'Get reels',
	action: 'Get Instagram reels',
	description:
		'Returns one item per reel from Instagram profiles, reel URLs or audio URLs, with caption, play and like counts. Each reel is charged, plus a small fee per run; transcripts cost extra.',
};

const { properties, option } = runHooks(rawOption, rawProperties);

export { option, properties };
