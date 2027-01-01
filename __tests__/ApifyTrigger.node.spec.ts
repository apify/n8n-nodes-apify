import nock from 'nock';
import { IDataObject, IHookFunctions } from 'n8n-workflow';
import { ApifyTrigger } from '../nodes/Apify/ApifyTrigger.node';
import { CredentialsHelper } from './utils/credentialHelper';
import { createLoadOptionsFunctions } from './utils/executeWorkflow';
import webhookWorkflow from './workflows/webhook/webhook.workflow.json';

const PRODUCTION_URL = 'https://n8n.example.com/webhook/first/webhook';
const TEST_URL = 'https://n8n.example.com/webhook-test/first/webhook';
const OTHER_WORKFLOW_URL = 'https://n8n.example.com/webhook/second/webhook';

describe('Apify Trigger Node', () => {
	const { checkExists, create, delete: remove } = new ApifyTrigger().webhookMethods.default;
	const credentialsHelper = new CredentialsHelper({ apifyApi: { apiToken: 'test-token' } });

	// The webhooks stored on the Apify side.
	let webhooks: IDataObject[];

	const createHookFunctions = (webhookUrl: string, parameters: IDataObject = {}) => {
		const [node] = webhookWorkflow.nodes;
		const staticData: IDataObject = {};

		return {
			...createLoadOptionsFunctions({
				credentialsHelper,
				node: {
					...node,
					parameters: {
						authentication: 'apifyApi',
						resource: 'actor',
						eventType: ['ACTOR.RUN.SUCCEEDED'],
						...node.parameters,
						...parameters,
					},
				},
			}),
			getNodeWebhookUrl: () => webhookUrl,
			getWorkflowStaticData: () => staticData,
		} as unknown as IHookFunctions;
	};

	// n8n only creates the webhook when `checkExists` doesn't find it.
	const activate = async (hookFunctions: IHookFunctions) => {
		if (!(await checkExists.call(hookFunctions))) {
			await create.call(hookFunctions);
		}
	};

	const requestUrls = () => webhooks.map(({ requestUrl }) => requestUrl);

	beforeEach(() => {
		webhooks = [];
		let created = 0;

		nock.disableNetConnect();
		nock('https://api.apify.com')
			.persist()
			.get('/v2/webhooks')
			.reply(200, () => ({ data: { items: webhooks } }))
			// Like the Apify API, return the existing webhook when the idempotency key was already used.
			.post('/v2/webhooks')
			.reply(201, (_uri, body) => {
				const request = body as IDataObject;
				let webhook = webhooks.find(
					({ idempotencyKey }) => idempotencyKey === request.idempotencyKey,
				);
				if (!webhook) {
					webhook = { id: `webhook-${++created}`, ...request };
					webhooks.push(webhook);
				}
				return { data: webhook };
			})
			.delete(/^\/v2\/webhooks\/[^/]+$/)
			.reply(204, (uri) => {
				webhooks = webhooks.filter(({ id }) => !uri.endsWith(`/${id}`));
				return '';
			});
	});

	afterEach(() => {
		nock.cleanAll();
		nock.enableNetConnect();
	});

	it.each([
		['Actor', {}],
		['Actor task', { resource: 'task', actorTaskId: { __rl: true, mode: 'id', value: 'task-id' } }],
	])('should register one webhook per workflow watching the same %s', async (_, parameters) => {
		const first = createHookFunctions(PRODUCTION_URL, parameters);
		const second = createHookFunctions(OTHER_WORKFLOW_URL, parameters);

		await activate(first);
		await activate(second);
		expect(requestUrls()).toEqual([PRODUCTION_URL, OTHER_WORKFLOW_URL]);

		await remove.call(second);
		expect(requestUrls()).toEqual([PRODUCTION_URL]);
	});

	it('should keep the production webhook when listening for a test event', async () => {
		const production = createHookFunctions(PRODUCTION_URL);
		const test = createHookFunctions(TEST_URL);

		await activate(production);
		await activate(test);
		expect(requestUrls()).toEqual([PRODUCTION_URL, TEST_URL]);

		await remove.call(test);
		expect(requestUrls()).toEqual([PRODUCTION_URL]);
	});

	it('should not duplicate the webhook when the same trigger creates it twice', async () => {
		const eventType = ['ACTOR.RUN.SUCCEEDED', 'ACTOR.RUN.FAILED'];

		await create.call(createHookFunctions(PRODUCTION_URL, { eventType }));
		await create.call(createHookFunctions(PRODUCTION_URL, { eventType: [...eventType].reverse() }));

		expect(requestUrls()).toEqual([PRODUCTION_URL]);
	});
});
