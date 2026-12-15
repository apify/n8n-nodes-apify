---
name: hosting-n8n-on-apix
description: Use when someone without a dev setup (a PM, tester or reviewer) needs a link to a running n8n with this repo's Apify node from a branch, or when asked to spin up, switch the branch of, update or tear down an n8n sandbox on apix (the Apify dev sandbox in the cloud)
---

# Hosting n8n on apix

## Overview

The `n8n` template in apify/apify-dev-sandbox runs n8n with this repo's node from a branch, on a
public `n8n` app. Its shared link, `https://<name>-<id>.sandbox.apify.dev`, works for anyone and
wakes the sandbox when it is asleep. The repo's `apix.yaml` does the setup and runs n8n; this
skill creates sandboxes and hands over the link.

**REQUIRED BACKGROUND:** apix-cloud for sandbox mechanics (boot states, tasks, timings). Needs the
`Apify_Dev_Sandbox` MCP tools.

## Before you start

The branch must be pushed to apify/n8n-nodes-apify and contain `apix.yaml` (on `master` since the
PR that added it). Check with `git ls-tree origin/<branch> apix.yaml`. Without it the repo is
cloned but n8n never starts: ask the user to merge `master` into the branch first.

## New sandbox

`sandbox_list` first. One sandbox per test, named `n8n-<short-slug>` (no slashes); don't take
over another test's sandbox without asking.

| # | Do | Notes |
|---|---|---|
| 1 | `sandbox_create` with the `n8n` `template_id` from `sandbox_templates` and `parameters: {"repos": "apify/n8n-nodes-apify:<branch>", "shared": "true", "description": "<what to try, no passwords>"}` | The default `c7i.xlarge` is enough |
| 2 | Wait for `sandbox_status` `running` + `connected` (note `shared_url`), then for `sandbox_list_services_and_tasks` to show the `n8n` service running | First start ~4 min: clone, build, n8n install |
| 3 | From your machine: `curl <shared_url>/__sandbox/status` → `{"state":"ready"}`, and `curl -b apify_demo_visited=1 <shared_url>/healthz` → 200 | The cookie skips the welcome page |
| 4 | Hand over (below) | |

## Existing sandbox

- **Asleep:** `sandbox_start`; n8n starts on boot (~1.5 min). Then step 3.
- **New commits on its branch:** restart it (`sandbox_stop`, then `sandbox_start`). Every start fast-forwards the repo and rebuilds the node.
- **Another branch:** `sandbox_stop`, then `sandbox_start` with `parameters: {"repos": "apify/n8n-nodes-apify:<branch>"}`. The repo switches to a fresh tip of that branch; n8n's accounts and workflows are kept.
- **Newer n8n:** `sandbox_exec` `rm -rf ~/n8n-app`, run `apix setup n8n-nodes-apify` as a task, then restart.
- **Tear down:** `sandbox_delete`, only when the user says testing is done. A shared sandbox is otherwise kept for 30 days unused.

## Handing over

- Give the user `shared_url` and have them open it **before sharing it**: a fresh n8n makes its first visitor the owner. They create that account; never type passwords or Apify tokens into it yourself. They invite testers under Settings → Users (without SMTP, n8n shows each invite link to copy).
- Testers add their own Apify API token as the credential. Runs go to production Apify and are billed to their account.
- Asleep, the link shows a page with **Start**; a click brings n8n back in about 1.5 minutes, and the sandbox stays up while people use it. Webhooks and API calls don't wake it (they get 503), so an Apify Trigger receives webhooks only while it's awake.
- Each sandbox has its own n8n accounts: a new sandbox means a new owner account.
- The Assistant (n8n's built-in AI) comes with its code sandbox preset (the `code-sandbox` service, when the branch's `apix.yaml` has it). Only the owner or an admin can finish setting it up, under Settings → Assistant: they pick **Anthropic** and paste a key. That setting covers the whole instance, so the key pays for every tester's chats. Members can chat but can't configure it.

## Common mistakes

| Symptom | Cause | Fix |
|---|---|---|
| The shared link says "services are not running" and offers Start although n8n runs | The sandbox predates the template starting n8n with `apix start --detach`, the only start the link counts | Click Start once |
| No `n8n` service after setup | The branch has no `apix.yaml` | Merge `master` into the branch |
| `/types/nodes.json` answers 401 | n8n requires a login for it | Check the node in the editor |
| "Error fetching from Strapi API (https://api.n8n.io/...)" in the n8n log | `n8n.io` is not on the egress allowlist | Harmless; `apix.yaml` turns off what it can |
| Assistant: "Client network socket disconnected before secure TLS connection was established" | The model provider isn't on the egress allowlist: `api.openai.com` and `generativelanguage.googleapis.com` are blocked, `api.anthropic.com` is allowed | Use Anthropic. Widening the list is up to the sandbox team |
| Assistant asks to "Add a code sandbox" | The branch's `apix.yaml` predates the `code-sandbox` service | Merge `master` into the branch and restart the sandbox. Or enter n8n Sandbox, `http://127.0.0.1:3200` and `SANDBOX_API_KEYS` from `~/n8n-code-sandbox/.env` if the service runs |
| Code the Assistant runs can't reach a site | Sandboxed code goes through the same egress allowlist: npm and PyPI work, most sites don't | Expected; same fix as above if a test needs a site |
| Wanting the sandbox awake without visitors | The idle watchdog is a cost control | Don't script around it; the shared link keeps it up while used. Ask the sandbox team if a test needs more |
