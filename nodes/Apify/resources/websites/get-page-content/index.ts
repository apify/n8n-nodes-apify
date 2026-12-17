import { INodePropertyOptions } from 'n8n-workflow';

import { properties as rawProperties } from './properties';
import { runHooks } from './hooks';

// The value is in n8n's Gateway credits allowlist: never rename it.
export const name = 'Get page content';

const rawOption: INodePropertyOptions = {
	name: 'Get Page Content',
	value: 'Get page content',
	action: 'Get the content of a web page',
	description:
		'Fetches one web page and returns its clean text and Markdown, title, description and language. The page is charged; the Browser crawler costs more.',
};

const { properties, option } = runHooks(rawOption, rawProperties);

export { option, properties };
