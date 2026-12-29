# Our Little World Dashboard Repair

Date: 2026-12-30

## Version verification

- Local checkout: `main` at `03c478bef5b9072a34c3d457c77c44562e8441b6`, clean before these edits.
- GitHub `main`: `03c478bef5b9072a34c3d457c77c44562e8441b6` (confirmed with `git ls-remote`).
- Historical target: `d6adaf33a441eac433ce1b5b02b4a54de09484e8`. The live dashboard and API source files match this target's relevant files; current main differs in README and test-only changes.
- Cloudflare: public `index.html`, `app.js`, `auth.js`, and `api-base.js` content hashes match local/GitHub `03c478` after normalizing checkout line endings. Cloudflare deployment metadata was not available, so no separate provider-reported commit SHA is claimed.
- Render: the connected `ourlittleworld-api` service reports a live deploy of `03c478bef5b9072a34c3d457c77c44562e8441b6` (`dep-dcq2cfjncjis738nnuqg`). The service control plane says auto-deploy is enabled, while checked-in `render.yaml` says `autoDeploy: false`.

## Reproduced root causes

1. Render runtime logs after the `03c478` deploy repeatedly report `Unknown column 'm.media_purpose' in 'where clause'` (including 2026-12-29 21:31 UTC). Migration 015 adds this column, but the production database has not received it. The health endpoint only checks connectivity, so it remains green while application queries fail.
2. Both `listWebsitesByOwner` and `findWebsiteByOwner` include the media-purpose expiry subquery. Website creation inserts the website first, then calls `findWebsiteByOwner`; the missing column therefore makes list return an error and makes create return an error after the row was inserted. Repeated create attempts can leave extra records.
3. Live Chrome also reports that the production CSP blocks Google Identity Services' `accounts.google.com/gsi/style` stylesheet. The login dialog opens, but this blocks the Google sign-in UI stylesheet.

## Changes made

- `backend/src/models/websiteModel.js`: if and only if a website read fails because `m.media_purpose` is absent, retry with the legacy image-expiry query. This keeps list and create working on the current schema, continues to calculate the 10-day expiry for legacy image rows, and preserves the full exemption query when migration 015 is present.
- `backend/tests/websiteModel.test.js`: cover website listing and post-insert creation against a schema missing `media_purpose`.
- `frontend/_headers` and `backend/src/server.js`: allow the Google Identity Services stylesheet origin in `style-src`.
- `backend/tests/production-compat.test.js`: add a regression assertion for the production static CSP.

No user website records were created, updated, or deleted. No database migration, commit, push, or deployment was run.

## Verification

- Full backend suite: 172 tests, 170 passed, 0 failed, 2 skipped. Skips require a loopback rehearsal backend/database and local Turnstile mock.
- ES-module syntax checks passed for frontend `auth.js` and `app.js`, plus backend `websiteModel.js` and `server.js`.
- `git diff --check` passed.
- Real Chrome against production: login dialog opened; `/api/auth/me` returned 401 without a session, and Google stylesheet CSP violation reproduced. Safe unauthenticated website-list and create requests both returned 401; no website was created.
- Live API health returned 200. Render readiness returned 200 with MySQL and Redis connected.
- Backend model regression tests exercise the missing-column fallback and verify create completes after the insert without creating duplicate records.

## Remaining limits and rollout

- Login, authenticated dashboard, and successful website creation could not be exercised end to end because no safe test account/session was available. No fake success response was used as proof of backend functionality.
- The code change has not been deployed; production continues using the old query and CSP until release.
- Migration 015 remains needed for media-purpose writes and the handwritten-letter/voice-note retention exemption. It is explicitly marked as production-sensitive in the migration file and was not run. The read fallback is a safe dashboard/create compatibility repair, not a substitute for that migration.
- To publish this repair, commit and push the reviewed changes. Render currently has auto-deploy enabled and will deploy the new `main` commit. Verify Render's new live deploy and then check Cloudflare's frontend header after its deployment path completes. Plan migration 015 separately with a backup and a reviewed migration run.
