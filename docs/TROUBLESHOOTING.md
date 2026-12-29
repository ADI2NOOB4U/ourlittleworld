# Our Little World — Troubleshooting

Common local and production issues verified against the codebase.

## 1. Two skipped tests in `npm test`
`backend/tests/integration.test.js` skips both live HTTP tests unless:
- A local rehearsal backend is running on `http://127.0.0.1:3001`.
- `TEST_DATABASE=our_little_world_rehearsal` is set.
- `GET /api/health/ready` returns `rehearsalDatabase: true`.
- `GET /api/auth/turnstile/config` returns `localMock: true`.

Never point `integration.test.js` at production TiDB or Redis.

## 2. Voice Notes microphone permission blocked in production
Ensure `frontend/_headers` (and generated `dist/_headers`) contains:
```text
Permissions-Policy: camera=(self), microphone=(self), geolocation=()
```
If `microphone=()` is set, browsers reject `getUserMedia({ audio: true })` immediately with `NotAllowedError`.

## 3. Admin Console shows "pending database migration"
`/api/admin/login-activity` and `/api/admin/audit` return safe `503 MIGRATION_PENDING` responses until migrations `012` and `013` are applied. `admin.html` uses `Promise.allSettled()` so the Users and Media panels still render cleanly.

## 4. PDF handwritten letters fail to save in production
Image letter pages (`JPG`/`JPEG`/`PNG`/`WebP`) work before migration `015`. PDF letter pages require migration `015_handwritten_letters_retention.up.sql` to add `'documents'` to `website_media.category` and `media_purpose`.

## 5. `REDIS_CONFIG_INVALID` or production Redis error
Production requires a non-localhost `REDIS_URL` (`redis://` or `rediss://`) injected from Render Key Value. Never hardcode credentials or fall back to `127.0.0.1` in production.

## 6. Chrome DevTools QA cannot attach (`DevToolsActivePort` ENOENT)
The `chrome_devtools` MCP server expects `DevToolsActivePort` inside Chrome's default profile (`%LOCALAPPDATA%\Google\Chrome\User Data\DevToolsActivePort`). Open your default Chrome profile and enable remote debugging at `chrome://inspect/#remote-debugging`.

## 7. Login works but websites fail to load or create
If website requests return `503 MIGRATION_REQUIRED`, the database is missing a table or column expected by the deployed backend. Apply pending migrations from the backend directory with `npm run db:migrate` (use `npm.cmd` in PowerShell), then retry. Production deployments do not run migrations automatically; review the migration instructions and take a recoverable database snapshot first.
