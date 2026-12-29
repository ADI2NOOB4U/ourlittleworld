# Our Little World Repair Report

Date: 2026-12-30

## Scope and baseline

- Checkout: branch `main`, commit `661b6455d8dfdd6438450f04cc291b54c007a9dd`; the tracked working tree was clean before this repair.
- The repository's static-build regression test deletes and regenerates the ignored `dist/` directory. `dist/` existed before the test and is now regenerated from the current frontend source; any hand-edits that existed only in that ignored generated directory were not preserved.
- The provided issue list was treated as reported symptoms, not as proof that every flow currently fails.
- No production data, secrets, migrations, commits, pushes, or deployments were changed.

## Root-cause map

| Reported area | Finding | Evidence and status |
|---|---|---|
| Google sign-in / auth UI | The production Content Security Policy omitted `https://accounts.google.com` from `style-src`. Google Identity Services tried to load `https://accounts.google.com/gsi/style` and Chrome blocked it. | Reproduced in live Chrome at 390, 1366, and 1920 px. Fixed in the static headers and backend Helmet policy; added a regression test. Deployment is still required for production to receive the fix. |
| Landing layout | No horizontal overflow on the landing page at the tested mobile and desktop widths. | Live Chrome measured `document.body.scrollWidth` equal to viewport width at 390, 1366, and 1920 px. |
| Startup and editor | Existing tests cover preview mode, local storage guards, server draft failures, dashboard deduplication, and editor lifecycle wiring. No blank screen or uncaught app exception reproduced on the production landing route. | Backend suite passed. Authenticated editor and signup journeys were not run because no test account or rehearsal environment was provided. |
| API availability | Health and readiness endpoints returned healthy responses; readiness reported MySQL and Redis healthy. | Live GET requests to `/api/health` and `/api/health/ready` returned HTTP 200. |
| Other reported symptoms | No additional production root cause was confirmed from the available unauthenticated route and repository evidence. | No speculative code changes made. |

## Files changed

- `frontend/_headers`: allow the Google Identity Services stylesheet origin in `style-src`.
- `backend/src/server.js`: keep the backend Helmet CSP in sync with the frontend policy.
- `backend/tests/production-compat.test.js`: assert the static production CSP permits that stylesheet.

## Verification

- `backend`: `npm.cmd test` — 175 tests total, 173 passed, 0 failed, 2 skipped. The skipped tests require a loopback backend using the rehearsal database and local Turnstile mock.
- JavaScript syntax: `frontend/js/app.js`, `auth.js`, `editor.js`, and `scroll-film.js` checked as ES modules — passed.
- Production browser: Chrome opened the live landing route with HTTP 200 at 390×844, 1366×768, and 1920×1080. No horizontal overflow was measured. The Google stylesheet CSP violation was reproduced.
- API: `/api/health` and `/api/health/ready` returned HTTP 200; readiness reported MySQL and Redis healthy.
- The static build and local asset-target check ran through the backend suite and passed.

## Blocked or incomplete checks

- Manual signup, login, Google OAuth completion, dashboard creation, upload, draft persistence, editor preview, publish, and recipient flows need a safe test account and must be exercised against a test environment. The live app's Google client configuration and OAuth origin settings cannot be confirmed by a landing-page visit.
- The full 10-size responsive matrix, cross-browser runs, screenshots, accessibility audit, and quantitative performance profiling were not completed. Only the three listed live Chrome viewports were measured.
- This repair has not been deployed, so the live site still serves the prior CSP until a deployment is approved and completed.

## Performance and security

- No performance improvement is claimed; no before/after benchmark was collected.
- The CSP change adds only the Google stylesheet origin. Existing script, frame, form, authentication, and authorization restrictions remain in place.
- The observed HTTP 401 during unauthenticated page startup was not treated as a defect without endpoint-level evidence; unauthenticated auth-state checks can legitimately return 401.

## Deployment and rollback

1. Review the local diff and run the backend suite.
2. Deploy the frontend header change and backend policy change through their normal release paths. No deployment was performed in this task.
3. In Chrome, open the login dialog and confirm the Google button stylesheet loads without a CSP violation; then run Google OAuth using a configured test account and verify the exact production origin is authorized in Google Cloud.
4. If the change causes an unexpected issue, revert the `style-src` additions in `frontend/_headers` and `backend/src/server.js`, then redeploy those revisions. No database rollback is needed.
