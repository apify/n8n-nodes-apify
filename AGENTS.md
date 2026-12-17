# AGENTS.md

Guidance for AI agents and contributors working in this repository. This is the single
instruction doc — `CLAUDE.md` is only a `@AGENTS.md` pointer, so put instructions here and
leave the pointer alone. `.github/workflows/agents-md-maintenance.yml` keeps this file in
sync on every PR.

## Project

`@apify/n8n-nodes-apify` — n8n community node package integrating the [Apify](https://apify.com)
platform. Ships two nodes (`Apify` action node, `ApifyTrigger` webhook node) and two credential
types: `apifyApi` (API key, everywhere) and `apifyOAuth2Api` (PKCE OAuth2, **n8n cloud only**).

## Commands

```bash
npm install            # engine-strict=true: hard-fails outside the Node engines range or on npm <11.10.0
npm run build          # -> dist/ (icons copied by gulpfile.js)
npm run dev            # n8n dev server with this node linked
npm run lint           # ESLint 9 + n8n-nodes-base rules; lint:fix to autofix
npx tsc --noEmit       # type check — same as CI
npm test               # jest; sets WEBHOOK_URL=https://localhost:5678
npm run format         # prettier on nodes/ and credentials/
```

Single test: `npx jest -t '<test name>'` or `npx jest <path>`.

CI runs lint → `tsc --noEmit` → build → test for PRs and pushes to `master` on Node 24.22.1 and
26.12.1: the first releases of each line patched for CVE-2026-111497, matching `package.json`
engines (`^24.22.1 || >=26.12.1`). Don't add Node 22: `npm ci` fails there
(`n8n-workflow` → `isolated-vm` requires Node 24). `publish.yml` builds and tests on 26.12.1 only;
`master` is already covered by the CI matrix. The README and `.nvmrc` ask contributors for
24.22.1, since `npm run dev` runs `n8n@latest`, which needs Node 24. Change the versions in all
of these together. `.npmrc` sets `min-release-age=7`, so
installing a package published in the last 7 days fails; Renovate opens weekly `chore:`
dependency PRs with a matching cooldown.

For trigger work on self-hosted n8n, export a public `WEBHOOK_URL` before `npm run dev` — n8n
otherwise mints `localhost` URLs Apify can't reach.

`apix.yaml` lets the `n8n` template in apify/apify-dev-sandbox run a branch in a cloud sandbox
whose shared link anyone can open, such as a PM or a tester. Create one with the `apix-cloud`
skill (`Apify_Dev_Sandbox` tools): template `n8n`, `repos=apify/n8n-nodes-apify:<branch>`,
`shared=true`, then hand over its `shared_url`; the template's
[README](https://github.com/apify/apify-dev-sandbox/blob/develop/coder/templates/n8n/README.md)
covers the rest. The branch must contain `apix.yaml`. A fresh n8n makes its first visitor the
owner, so whoever asked opens the link before sharing it, and testers add their own Apify token.
Setup builds the node with `.nvmrc`'s Node but installs and runs n8n on **Node 24**: n8n's
native dependencies download prebuilt binaries there, while on 26
`@confluentinc/kafka-javascript` compiles from source for minutes. Keep the service's stdin on
`/dev/null` (n8n reads the terminal, and a background process that does is stopped) and n8n.io
calls off (not on the sandbox's egress allowlist). The template sets `N8N_EDITOR_BASE_URL`,
`WEBHOOK_URL` and `N8N_PUSH_BACKEND=sse`. Check both `nvm` lines there when the Node versions
change.

## Architecture

### Request layer — `nodes/Apify/resources/genericFunctions.ts`

Everything funnels through `apiRequest`, which reads the node's `authentication` parameter,
resolves credentials, stamps the `x-apify-integration-*` headers, forces `json: true`, and
applies `DEFAULT_REQUEST_TIMEOUT_MS` (60s, overridable per call). Retry policy is load-bearing:
429/5xx retry with exponential backoff, and status-less network errors (socket timeout, reset,
DNS) retry **only when `method === 'GET'`** — never widen that to POST, or a retried run-start
creates duplicate Actor runs.

`apiRequest` also rewrites the `full-permission-actor-not-approved` error into an actionable
message. The approval URL is validated and goes only in `description` — n8n rewrites any
`message` containing an error code — as plain text for AI tools and an escaped `<a>` for the UI.

Rethrow caught errors with `toNodeApiError`, never a bare `new NodeApiError(node, error)`.
`NodeApiError` only passes through its own instances (`instanceof`), so when a second
`n8n-workflow` copy sits next to the node (a linked dev setup, some manual installs), n8n's error
is rebuilt and loses `context`, which the missing-build and approval handling read.

`pollRunStatus` is bounded — the run's own `timeoutSecs` plus a 5m grace, falling back to 24h
when the run reports no timeout, then it throws. Don't reintroduce unbounded polling. Timeout
constants live in `helpers/consts.ts`.

`executeAndLinkItems` owns the per-input-item loop, `pairedItem` linking, and `continueOnFail()`.
Input iteration there and in `executeActor` has caused duplicate-run regressions before, so
change it carefully.

### Node → resource → operation tree

`Apify.node.ts` is thin: properties from `Apify.properties.ts`, methods from `resources/index.ts`,
`execute` delegating to `resources/router.ts`. Only the action node sets `usableAsTool: true`.

Every level of `nodes/Apify/resources/` repeats the same shape:

- **Operation folder** (`actors/run-actor/`) — `properties.ts`, `execute.ts`, `index.ts`
  (exports `name`, `option`, `properties`), `hooks.ts` (a transform point, mostly identity).
- **Resource folder** (`actors/`) — `index.ts` builds the Operation select from each operation's
  `option`; `router.ts` switches on `resource`/`operation` and calls the handler.
- **Top level** — `resources/index.ts` builds the Resource select over the resources
  (`Actors`, `Actor tasks`, `Actor runs`, `Datasets`, `Google Maps`, `Google Search`,
  `Key-Value Stores`) and merges all methods.

Resource and operation values are the human-readable strings (`'Actors'`, `'Run actor'`), used
verbatim in `displayOptions.show` and the router switches. Import the exported `name` constants
instead of retyping them.

### Resource locators — `resources/*ResourceLocator.ts`

`resources/hooks.ts` composes the `override*Properties` functions, which walk the assembled
property array and rewrite properties **by name** (`actorId`, `actorTaskId`, `runId`, `storeId`,
`recordKey`) into `resourceLocator`s, sometimes injecting a companion property such as
`actorSource`; the same files export the `listSearch` methods those locators call. So an
operation can declare a plain `string` `actorId` and still render as a searchable picker — and
property names matter more than their declared types.

### Run-starting operations — `resources/executeActor.ts`

Shared by `actors/run-actor`, `actors/run-actor-and-get-dataset`, `actor-tasks/run-task`,
`actor-tasks/run-task-and-get-dataset`: parse the input JSON (`customBodyParser` tolerates an
object, which AI Agent tool calls sometimes send), fetch the Actor, resolve the build, assemble
the query string, POST with `waitForFinish=0`, then poll separately when the caller waits.
The two `actors/` operations read input through `getActorInput` (`resources/actorInput.ts`):
`actorInputMode` `json` (default, `customBody`) or `schema`, an `actorInput` resource mapper whose
fields `getActorInputFields` loads from the input schema of the `build` tag's build, else the default.

`maxTotalChargeUsd` ("Maximum Cost per Run (USD)", `default: null`, `minValue: 0`) is hand-written
on all four and sent **only when non-null and `> 0`** — `0`/empty deliberately means no limit.
`Apify.node.spec.ts` asserts every run-starting operation exposes it, so add it to any new one.

### Server Actors — `actors/send-server-actor-request/`, `resources/serverActor.ts`

`Actors → Send Server Actor request` sends one request to the Actor's `standbyUrl` and never
starts a run. It is a separate operation on purpose: "Run" means an Actor run object across
Apify's API and docs, so don't fold it back into `Run actor`. Its value
`'Send Server Actor request'` is stored in workflows, so never rename it; the label is Title Case
only because n8n's linter requires it. The operation folder holds its fields and the request flow
like any other; `resources/serverActor.ts` holds what other Server Actor code shares
(`getServerActorOrigin`, `SERVER_ACTOR_MESSAGES`), and the HTTP helpers it uses
(`decodeResponseBody`, `getErrorFromBody`, `parseJsonParameter`, `isTimeoutError`,
`toDescriptionText`) live in `genericFunctions.ts` for any operation. A Server Actor is
`actorStandby.isEnabled` plus a `standbyUrl` on `APIFY_ACTOR_HOST_SUFFIX` (the token never goes
elsewhere, and a path like `//other.host` can't move it). The `endpoint` select lists the default
build's OpenAPI (`webServerSchema`, read by the pure helpers in `resources/serverActorOpenApi.ts`)
and fills the `endpointParameters` resource mapper; `execute.ts` re-checks a saved endpoint is
still in that OpenAPI. Only `Custom Path` (`CUSTOM_ENDPOINT`) uses `endpointMethod`,
`endpointPath` and JSON `endpointQuery`/`endpointBody`; don't reuse `customBody`, which is Run
actor's Input JSON.

The request uses `disableRetries`, `ignoreHttpStatusErrors`, `encoding: 'arraybuffer'` and
`SERVER_ACTOR_REQUEST_TIMEOUT_MS` (310 s, above Apify's 300 s so its 504 wins over n8n's
misleading "server is offline"). It also sets `disableFollowRedirect`: n8n re-sends the token on
a redirect to any host, so a 3xx comes back as the result. Errors carry the Actor's own message,
set again after building the `NodeApiError` because n8n rewords any message containing a Node
error code (`ETIMEDOUT` becomes "Retry on Fail" advice); never add retries or wording that
suggests Retry On Fail, since every request may be charged. Binary responses throw.
n8n renders error descriptions as HTML (sanitized, but links and images pass), so Actor-supplied
text there goes through `toDescriptionText`, which escapes it except in AI tool mode, where the
description reaches the agent as plain text.

### Use-case operations (Gateway credits) — `resources/useCases.ts`

Curated operations such as `Google Maps → Search places` run one fixed Actor, so n8n Cloud can
offer them on Gateway credits, billed through n8n's shared Apify account. n8n's
`supportedActions` allowlist keys on the literal `resource`/`operation` values, so those are a
public contract: never rename them. The generic operations stay off the allowlist.

Each operation folder (`google-maps/search-places/`) adds a `spec.ts` exporting a `UseCaseSpec`:
`actorId`, the `maxResults` count (plus any `extraLimits`) with `default`/`min`/`hardMax`, the
other node `parameters`, the Bronze `eventPricesUsd`, `buildInput` (node parameters to Actor
input, including fixed values that keep paid add-ons off), `getMaxItems` (the dataset `limit`) and
`estimateMaxChargeUsd`. Its `execute.ts` only calls `executeUseCase`, which starts the run on the
default build, waits with `pollRunStatus`, throws unless the run SUCCEEDED, and reads at most
`getMaxItems` dataset items. Send counts explicitly: these Actors read an empty count as no limit.

Gateway mode is `node.credentials.apifyApi.__aiGatewayManaged === true` with `apifyApi`
authentication. Only then are counts clamped to `hardMax` and `maxTotalChargeUsd` set to the
estimate (the start fee assumes 32 GB, so no Actor lookup is needed); regular mode sends the
user's values with no cap, and these operations have no `maxTotalChargeUsd` field. Defaults and
hard maxes marked `// provisional` await sign-off. Use-case operations take no resource locators,
`loadOptions` or `listSearch`, so they work with only a gateway credential.
Property `default`s go through a plain identifier (`const placesDefault = PLACES.default`), as
n8n's lint can't read a member expression, and the lint wants singular resource names, so the
`Google Maps` value is labelled `Google Maps Place`.

To add one: copy `google-maps/search-places/`, write its `spec.ts` from the Actor's input schema
and pricing, register it as in "Adding an operation", and test both modes with `nock`.

### Trigger node — `ApifyTrigger.node.ts`

Self-contained: its own properties (reusing the Actor/task locator overrides) plus
`webhookMethods.default` against `/v2/webhooks`, with a deterministic idempotency key on create
and the webhook id kept in workflow static data. `normalizeEventTypes` expands the `any` option
into the four terminal `ACTOR.RUN.*` events.

## Adding an operation

1. Copy an existing operation folder; every property needs `displayOptions.show` for both
   `resource` and `operation`.
2. Register it in the resource's `index.ts` (the `operations` array — but `operationsV1` *and*
   `operationsV2` under `actors/` — plus `rawProperties`) and in its `router.ts` (import `name`,
   add a `case`).
3. If it starts a run, go through `executeActor` and add `maxTotalChargeUsd` — unless it's a
   use-case operation, which goes through `executeUseCase` instead.
4. Add a workflow fixture under `__tests__/workflows/<resource>/` and a `nock`-backed spec.

## Testing

Specs live in `nodes/Apify/__tests__/**/*.spec.ts` — excluded from the build, ignored by ESLint,
type-checked via `__tests__/tsconfig.json`. They drive the real node through
`__tests__/utils/executeWorkflow.ts`, a hand-rolled `IExecuteFunctions` stub that issues genuine
HTTP requests so `nock` can intercept them. Consequences:

- Fixtures are exported n8n workflow JSON. To test a non-default parameter, spread the fixture
  and override that node's `parameters` (see the `maxTotalChargeUsd` cases) — don't add a fixture.
- The stub's `getNodeParameter` mirrors n8n by resolving dotted paths (`actorInput.value`) and
  falling back to the caller-supplied default. Don't "simplify" it to a bare lookup, or handlers
  that rely on defaults will see `undefined` in tests only.
- It wraps HTTP failures in a `NodeApiError` keeping the parsed body on `error.context.data`,
  which is what the permission-approval handling reads.
- Assert via `__tests__/utils/getNodeResultData.ts` and always check `scope.isDone()`.
- `nock` is held at v14 by a `packageRules` entry in `renovate.json5`: v15 is ESM-only and the
  Jest/ts-jest setup is CommonJS. Lift the hold only together with moving Jest to ESM.

## Conventions and gotchas

- **Never put `"AI"` in a codex `subcategories` block.** n8n's node creator drops *every* action
  for a node whose `codex.subcategories.AI` contains `Tools` without `Root Nodes`, so the node
  lands on the canvas with its default resource/operation instead of showing the action list —
  and it buys nothing, since AI Agent tool placement comes free from `usableAsTool: true` (n8n
  clones the node into `apifyTool` and stamps the AI codex itself). `subcategories.Tools` is safe.
- `nodes.config.js` (the `@n8n/node-cli` OpenAPI generator config) and `nodes/Apify/properties.json`
  are historical: `openapi.yaml`/`openapi.config.json` aren't in the repo, nothing imports
  `properties.json`, and `npm run merge:api` can't run as-is. The live properties are the
  hand-written `resources/**/properties.ts` — edit those.
- `package.json#main` is the empty `index.js` stub; n8n loads the compiled paths under the `n8n`
  field, so run `npm run build` before linking or testing in n8n. Never commit `dist/`.
- `Actors → Scrape single URL` returns page metadata plus **only** the selected `outputFormat`
  (`markdown` default / `html` / `text`). The scraper returns all three regardless of the
  `saveHtml`/`saveMarkdown` flags, so `execute.ts` strips them and re-adds the chosen one — keep
  that when adding fields, or the lean AI-tool output contract breaks. An `includeMetadata`
  toggle existed briefly and was reverted; don't re-add it. The operation is **deprecated**
  in favor of `Web Fetch` via light versioning: `Apify.node.ts` sets `version: [1, 2, 2.1]` so new
  nodes are `typeVersion: 2.1`. The scrape option and all its properties carry `'@version': [1]`
  in `displayOptions.show` (the action is hidden from new v2 nodes but existing typeVersion-1
  workflows still execute it), and a `notice` property shows the deprecation copy. Its value
  `'Scrape single URL'` must never be renamed — existing workflows store it.
- `Actors → Web Fetch` calls the Web Fetch standby Actor (`webFetchBaseUrl` from `getBaseUrls`,
  resolved through `apiRequest`'s absolute-URL branch) with a single POST
  and passes the response envelope (`url`, `fetch`, `metadata`, one key per requested `formats`
  entry) through verbatim — no `pollRunStatus`, no dataset fetch, no stripping. Web Fetch errors
  arrive as a flat `{ code, error }` or a nested `{ error: { message, type } }` body; both are
  mapped to a `NodeApiError` in the operation (the custom message must go in the `options` arg —
  n8n rewrites messages set on the `errorResponse` when an `httpCode` is present, so build a fresh
  `NodeApiError` instead of wrapping the caught one). Headers are a JSON-type parameter
  defaulting to `'{}'` (empty-string would make n8n's JSON editor throw "Unexpected end of JSON
  input"); invalid or non-object input throws a `NodeOperationError` with an actionable message.
- `key-value-stores/get-key-value-store-record` bypasses `apiRequest` because it needs
  `returnFullResponse` + `encoding: 'arraybuffer'` for binary records, which `apiRequest`'s
  `json: true` precludes. It resolves the `authentication` parameter and `getBaseUrls` itself.
- n8n's node-creator action sidebar (via `useActionsGeneration.ts` → `resourceCategories()`)
  filters operation *properties* by `@version` but maps every *option* unconditionally —
  option-level `displayOptions` (including `'@version'`) is never evaluated there. This is why
  `Actors` ships two `operation` selects: one with `'@version': [2, 2.1]` (5 options, no scrape)
  for new nodes, and one with `'@version': [1]` (all 6, incl. the deprecated option) for
  typeVersion-1 workflows. If a future v3 changes the operation list, the `[2, 2.1]` gate on the
  v2 select must be widened to `[2, 2.1, 3]`.
- Version 2.1 (the default) is a marker only: requests go to the credential's base URLs instead
  of hardcoded hosts, behaviour is identical across versions.
- Base URLs: `apifyApi` has hidden `baseUrl` / `webFetchBaseUrl` fields (defaults
  `APIFY_API_URL` / `WEB_FETCH_STANDBY_URL` from `helpers/consts.ts`) so n8n can route the node
  through its gateway; the credential test uses `baseUrl`, falling back to `APIFY_API_URL` for
  credentials saved before the field existed. `getBaseUrls` in `genericFunctions.ts` resolves
  them for the node's `authentication` mode — OAuth2 always uses the defaults. Don't hardcode
  hosts in operations. Server Actor requests go to the Actor's own absolute `standbyUrl`.
- Conventional Commits (`feat:`, `fix:`, `chore:`, `ci:`, `docs:`); PRs target `master`.
- Never bump the version by hand. Publishing a GitHub Release tagged `vX.Y.Z` makes
  `release-published.yml` dispatch `publish.yml` on `master` (the tag must be on `master`, or it
  fails): build, test, `npm version`, a signed `chore(release): … [skip ci]` commit, and
  `npm publish --provenance --access public`.
