import { INodeProperties } from 'n8n-workflow';

import { HTTP_METHODS } from '../../../helpers/consts';
import { serverActorLocatorProperty } from '../../actorResourceLocator';
import {
	CUSTOM_ENDPOINT,
	MCP_ONLY,
	NO_ACTOR_SELECTED,
	NO_SERVER_INTERFACE,
} from '../../serverActor';

const show = {
	resource: ['Actors'],
	operation: ['Send Server Actor request'],
};
// Endpoint values that only carry a message: no request fields for them.
const placeholders = ['', NO_ACTOR_SELECTED, NO_SERVER_INTERFACE, MCP_ONLY];

export const properties: INodeProperties[] = [
	serverActorLocatorProperty({ show }),
	{
		displayName: 'Endpoint Name or ID',
		name: 'endpoint',
		type: 'options',
		required: true,
		default: '',
		description:
			'The endpoint to send the request to, from the Actor\'s OpenAPI definition. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
		typeOptions: {
			loadOptionsMethod: 'listServerActorEndpoints',
			loadOptionsDependsOn: ['actorId.value'],
		},
		// Clears the endpoint when the Actor changes, so the previous Actor's endpoint isn't left
		// selected. When a field named in `displayOptions` changes, n8n's editor drops a value that
		// isn't in the static `options`, and these are always empty: the editor lists the loaded
		// ones instead, and n8n's run-time check skips fields with a `loadOptionsMethod`. The editor
		// does that only for a displayed field, judged without parameters left at their default, so
		// `show` leaves out `resource`: 'Actors' is its default. The operation alone is enough.
		options: [],
		displayOptions: { show: { operation: show.operation }, hide: { actorId: [''] } },
	},
	{
		displayName: 'Method',
		name: 'endpointMethod',
		type: 'options',
		default: 'GET',
		options: HTTP_METHODS.map((method) => ({ name: method, value: method })),
		displayOptions: { show: { ...show, endpoint: [CUSTOM_ENDPOINT] } },
	},
	{
		displayName: 'Path',
		name: 'endpointPath',
		type: 'string',
		default: '/',
		placeholder: '/search',
		description: "Path on the Actor's server, starting with /",
		displayOptions: { show: { ...show, endpoint: [CUSTOM_ENDPOINT] } },
	},
	{
		displayName: 'Query Parameters',
		name: 'endpointQuery',
		type: 'json',
		default: '{}',
		description: 'Query parameters as a JSON object, e.g. {"limit": 10}',
		displayOptions: { show: { ...show, endpoint: [CUSTOM_ENDPOINT] } },
	},
	{
		displayName: 'Body',
		name: 'endpointBody',
		type: 'json',
		default: '{}',
		description: 'JSON request body',
		displayOptions: {
			show: {
				...show,
				endpoint: [CUSTOM_ENDPOINT],
				endpointMethod: ['POST', 'PUT', 'PATCH', 'DELETE'],
			},
		},
	},
	{
		displayName: 'Parameters',
		name: 'endpointParameters',
		type: 'resourceMapper',
		noDataExpression: true,
		default: {
			mappingMode: 'defineBelow',
			value: null,
		},
		typeOptions: {
			loadOptionsDependsOn: ['actorId.value', 'endpoint'],
			resourceMapper: {
				resourceMapperMethod: 'getServerActorEndpointFields',
				mode: 'add',
				valuesLabel: 'Parameters',
				fieldWords: {
					singular: 'parameter',
					plural: 'parameters',
				},
				addAllFields: true,
				multiKeyMatch: false,
				supportAutoMap: false,
			},
		},
		// Shown only once a documented endpoint is chosen.
		displayOptions: { show, hide: { endpoint: [...placeholders, CUSTOM_ENDPOINT] } },
	},
];
