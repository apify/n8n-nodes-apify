# PUBLISH.md

How to check that a release of `@apify/n8n-nodes-apify` actually shipped. Written for an agent
that follows up on releases.

A release is **done** when both are true:

1. npm has version `X.Y.Z`.
2. n8n lists version `X.Y.Z` (its public API and https://n8n.io/integrations/apify/).

npm comes first and n8n follows: n8n reviews each new npm version, and only after the review
passes does it publish the version to n8n Cloud and update its integration page. So "on npm but
not on the n8n page" is the normal state while a review is running. It is also the state where
n8n's reviewers may have sent comments by email that a maintainer has to act on.

Do the stages in order. Each one ends on a **verdict**: `done`, `pending` (not there yet, check
again later), or `failed` (needs a human). Stop at the first stage that isn't `done` and report
it.

## How a release flows

1. A maintainer publishes a GitHub Release tagged `vX.Y.Z`. The tag must be on `master`.
2. `release-published.yml` dispatches `publish.yml` on `master`.
3. `publish.yml` builds, tests, commits `chore(release): set version to X.Y.Z [skip ci]` to
   `master`, and runs `npm publish --provenance --access public`. Self-hosted n8n users can
   install the version from here on. n8n only accepts verified nodes published from GitHub
   Actions with provenance, so a hand-published version never reaches Cloud.
4. n8n reviews the npm version. Review can take **up to four weeks**, and n8n emails the
   maintainers as it goes, including any change requests.
5. Once the review passes, n8n publishes the version to n8n Cloud and the integration page
   shows the new version.

## Stage 1: npm

```bash
npm view @apify/n8n-nodes-apify@X.Y.Z version      # prints X.Y.Z when it is published
npm view @apify/n8n-nodes-apify dist-tags.latest   # should be X.Y.Z
# publish timestamp of X.Y.Z (npm sometimes wraps the result in an array, hence the jq guard)
npm view @apify/n8n-nodes-apify time --json | jq -r 'if type=="array" then .[-1] else . end | .["X.Y.Z"]'
```

The package page (https://www.npmjs.com/package/@apify/n8n-nodes-apify) should show a
"Provenance" section linking back to a `publish.yml` run.

- `done`: `X.Y.Z` exists, `latest` points to it, and it has provenance.
- `pending`: the `publish.yml` run for the tag is still queued or in progress
  (`gh run list --workflow publish.yml -L 5`).
- `failed`: the version is missing after the run finished, `latest` points elsewhere, or there
  is no provenance. Find out why from the run:

  ```bash
  gh run list --workflow publish.yml -L 5
  gh run view <run-id> --log-failed
  ```

  Common causes: the tag isn't on `master` (the first step fails with `vX.Y.Z is not on
  master`), tests failed, or the npm token or environment broke. `publish.yml` skips
  `npm publish` when the version already exists, so a run marked "success" can still have
  published nothing; check the "Publish to npm" step log. Report the failing step and its log
  lines.

## Stage 2: n8n

There is no n8n CLI command that shows which version n8n has released. Neither `n8n` (only
`community-node --uninstall` touches community packages) nor `n8n-node` (`build`, `dev`, `lint`,
`new`, `release`, `cloud-support`) reports it. What n8n itself reads is a public JSON API that
needs no auth: every n8n instance fetches its verified-node list from
`https://api.n8n.io/api/community-nodes` (`N8N_VETTED_NODE_TYPES_PRODUCTION_URL` in n8n's
`packages/cli/src/modules/community-packages/community-node-types-utils.ts`), and verified
installs, which is how Cloud users get the node, can only pick a version and checksum listed
there. So querying that API is the same check n8n does, and
the integration page shows the same data.

```bash
curl -sSg 'https://api.n8n.io/api/community-nodes?filters[packageName][$eq]=@apify/n8n-nodes-apify' \
  | jq '.data[].attributes | {name, npmVersion, isPublished, publishedAt, checksum,
        versions: [.nodeVersions[].npmVersion]}'
npm view @apify/n8n-nodes-apify@X.Y.Z dist.integrity
```

It returns one entry per node: `@apify/n8n-nodes-apify.apify` and
`@apify/n8n-nodes-apify.apifyTrigger`. Keep the `packageName` filter: the unfiltered list is
paginated (25 per page), so Apify is usually missing from it. On the `.apify` entry,
`nodeVersions` lists every version n8n has approved. A version that went to npm but is missing
there never reached Cloud (0.6.8, 0.7.0 and 0.8.0 are examples). The `.apifyTrigger` history
only starts at 0.6.9, so use `.apify` for history.

Then confirm on https://n8n.io/integrations/apify/: the header card at the top (Apify logo,
"Created by Apify") shows `Version` followed by the version number, and the page says the node
is "verified by n8n". The page can lag the API briefly.

- `done`: both entries have `npmVersion` `X.Y.Z` and `isPublished` `true`, `checksum` equals
  npm's `dist.integrity` for `X.Y.Z` (n8n approved exactly the tarball on npm), and the page
  shows `X.Y.Z`. The release is complete; skip stage 3.
- `pending`: `npmVersion` is older. n8n hasn't finished its review. Go to stage 3. If the API
  already shows `X.Y.Z` and only the page is behind, check the page again later.
- `failed`: the entries are gone, `isPublished` is `false`, the checksum doesn't match npm, or
  the page no longer says "verified by n8n".

If the release added, renamed or deprecated an operation, also check that the page's operation
list matches.

## Stage 3: n8n's review emails

Reach this stage only when stage 2 is `pending`. If you can't read the maintainers' email, say
so in the report, leave the stage unchecked, and give the npm publish date so a maintainer can
judge how long the review has been running.

Search the inbox for n8n's messages since the npm publish date. Search terms that work:
`from:n8n.io`, `creators.n8n.io`, `Creator Portal`, `n8n-nodes-apify`, `verification`,
`community node`. Read whole threads, not only the newest message.

Sort what you find:

- **Changes requested**: the reviewers left comments about the code, UX, README or guidelines.
  Quote each comment and point to the files or operations it names. n8n's rules include: no
  runtime dependencies in verified nodes, published through GitHub Actions with provenance, a
  README, and following their technical and UX verification guidelines. Fixing a comment usually
  means a code change and a new release.
- **Rejected**: quote the reason.
- **Approved**: n8n says the version passed. The page should update soon; check stage 2 again
  later.
- **Nothing yet**: normal for up to four weeks after the npm publish.

Only read. Replying to n8n, or changing anything in the Creator Portal
(https://creators.n8n.io/nodes), is the maintainers' call. Write any reply as a draft in your
report.

- `pending`: approved but the page hasn't updated yet, or no news and it's been less than four
  weeks since the npm publish.
- `failed`: changes requested, rejected, or four weeks passed with no news.

## Report

End with one line per stage, so a maintainer can act on it at a glance:

```text
vX.Y.Z
1 npm          done     latest=X.Y.Z, provenance ok, published 2026-11-20
2 n8n          pending  API and page show 0.9.0
3 n8n review   failed   changes requested 2026-11-28: "<quoted comment>"
```

Follow it with the details behind any `pending` or `failed` stage: log lines, quoted review
comments, and what you think the next step is.
