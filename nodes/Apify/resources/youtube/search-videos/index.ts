import { INodePropertyOptions } from 'n8n-workflow';

import { properties as rawProperties } from './properties';
import { runHooks } from './hooks';

// The value is in n8n's Gateway credits allowlist: never rename it.
export const name = 'Search videos';

const rawOption: INodePropertyOptions = {
	name: 'Search Videos',
	value: 'Search videos',
	action: 'Search YouTube videos',
	description:
		'Searches YouTube or reads channels, playlists and videos, and returns one item per video with its title, channel, views and optional subtitles. Each video is charged; a date filter and AI transcription cost extra.',
};

const { properties, option } = runHooks(rawOption, rawProperties);

export { option, properties };
