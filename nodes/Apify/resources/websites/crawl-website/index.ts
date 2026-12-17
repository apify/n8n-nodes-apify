import { INodePropertyOptions } from 'n8n-workflow';

import { properties as rawProperties } from './properties';
import { runHooks } from './hooks';

// The value is in n8n's Gateway credits allowlist: never rename it.
export const name = 'Crawl website';

const rawOption: INodePropertyOptions = {
	name: 'Crawl Website',
	value: 'Crawl website',
	action: 'Crawl a website into clean text',
	description:
		'Crawls a website from its start URLs and returns one item per page with its clean text and Markdown, title, description, language and crawl details. Suited to AI and RAG. Each page loaded is charged; the Browser crawler costs more per page.',
};

const { properties, option } = runHooks(rawOption, rawProperties);

export { option, properties };
