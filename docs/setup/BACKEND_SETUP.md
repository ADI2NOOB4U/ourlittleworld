# Backend Setup

## Primitives

- Node.js Express API in `backend/`
- MySQL 8.4 source of truth
- Redis 7 sessions, caching and login limiting
- bcryptjs password hashing
- HttpOnly session cookie plus double-submit CSRF cookie
- Private local media storage adapters; not public static directories

## Docker Desktop

Docker is optional for development. Start Docker Desktop, then:

```powershell
cd C:\Users\maste\Desktop\code
docker compose up -d mysql redis
docker compose ps
```

Compose currently uses MySQL port `3306` and Redis port `6379`. Change the placeholders in `docker-compose.yml` and `backend/.env` together.

## Native services

If Docker is unavailable:

1. Install MySQL 8.4 and Redis 7.
2. Create a database and application user:

```sql
CREATE DATABASE our_little_world CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'our_little_world'@'localhost' IDENTIFIED BY 'change-me';
GRANT ALL PRIVILEGES ON our_little_world.* TO 'our_little_world'@'localhost';
FLUSH PRIVILEGES;
```

3. Start Redis at `127.0.0.1:6379`.

## Environment

Copy the placeholder environment file:

```powershell
Copy-Item backend/.env.example backend/.env
```

Edit `backend/.env` before use. Never commit real credentials.

Authentication environment variables:

```env
GOOGLE_CLIENT_ID=
EMAIL_PROVIDER=resend
RESEND_API_KEY=
EMAIL_FROM=Our Little World <noreply@example.com>
APP_URL=http://127.0.0.1:3001
FRONTEND_URL=http://127.0.0.1:8765
EMAIL_DEV_MODE=false
LOCAL_TEST_MODE=
TURNSTILE_LOCAL_MOCK=false
```

#### Local rehearsal Turnstile mock

When the Cloudflare browser script is blocked, the optional local mock lets the frontend continue registration testing without loading that script. Enable it only in the backend process environment for the rehearsal session:

```powershell
$env:NODE_ENV = "development"
$env:LOCAL_TEST_MODE = "isolated"
$env:TURNSTILE_LOCAL_MOCK = "true"
$env:HOST = "127.0.0.1"
$env:MYSQL_DATABASE = "our_little_world_rehearsal"
```

All five values are required. The server must bind to `127.0.0.1` or `localhost`, and the database must be exactly `our_little_world_rehearsal`. If any check fails, the frontend receives the normal non-mock config and the backend follows its existing Siteverify path (or fails closed if real verification is not configured); it never falls back to the mock. Confirm the backend's other `MYSQL_*` settings point only to the rehearsal instance before starting it. Do not set these values in production configuration or expose a mock-enabled server through a tunnel.

In mock mode the Turnstile widget displays **“Local Turnstile mock active (rehearsal only)”** and submits the fixed token `OLW-LOCAL-TURNSTILE-MOCK-ONLY`. The backend accepts that token only when every gate above passes; other tokens are rejected. The frontend/backend mock is for local development only and must never be deployed. Disable it by setting `TURNSTILE_LOCAL_MOCK=false` (or removing it), then restart the backend and reload the browser page. The ordinary Cloudflare verification flow remains in effect when disabled.

Google setup:

1. Create or select a Google Cloud project.
2. Configure the OAuth consent screen.
3. Create a Web OAuth client.
4. Add each exact frontend origin to Authorized JavaScript origins.
5. Set `GOOGLE_CLIENT_ID` to the Web client ID. ID-token sign-in does not require a client secret in the browser flow.

Resend setup:

1. Add and verify the sending domain.
2. Create a Resend API key.
3. Set `RESEND_API_KEY` and `EMAIL_FROM`.
4. Set `APP_URL` and `FRONTEND_URL` to the deployed service origins.
5. Set `EMAIL_DEV_MODE=false` or remove it in production. Production startup requires Resend configuration.

## Install and migrate

```powershell
cd C:\Users\maste\Desktop\code\backend
npm.cmd install
npm.cmd run db:migrate
npm.cmd run dev
```

For a managed MySQL service that requires TLS, set `MYSQL_SSL=true` before running migrations. Both the application pool and standalone migration connection then require TLS 1.2 or newer and verify the server certificate. Set `MYSQL_SSL_CA` to the CA certificate path when the service requires a specific CA; relative paths are resolved from the backend directory. Leave `MYSQL_SSL` unset or set it to `false` for local MySQL; TLS is not enabled in that case. The migration connection keeps `multipleStatements` enabled because migration files contain multiple SQL statements.

### TiDB Cloud connectivity check

The optional connection test uses only `backend/.env.tidb.local`; it does not load `backend/.env`, the rehearsal config, or inherited MySQL settings. This file is ignored by Git. Set the database to `our_little_world`, provide the generated TiDB password locally, keep TLS enabled, and ensure the CA file exists at the configured path:

```env
MYSQL_HOST=gateway01.ap-southeast-1.prod.aws.tidbcloud.com
MYSQL_PORT=4000
MYSQL_DATABASE=our_little_world
MYSQL_USER=35n8811ZNB2Wzc1.root
MYSQL_PASSWORD=<your-generated-password>
MYSQL_SSL=true
MYSQL_SSL_CA=certs/isrgrootx1.pem
```

From the `backend` directory, run `npm.cmd run db:test-tidb`. Before opening a connection, the script requires the approved TiDB host, port `4000`, database `our_little_world`, non-empty credentials, and `MYSQL_SSL=true`. It reads and parses the configured PEM CA, requires a valid CA certificate, and fails closed on missing, malformed, or currently invalid CA data. The TLS connection uses TLS 1.2 or newer and certificate verification. The test does not load `.env`, the rehearsal file, or inherited MySQL settings; invalid or missing settings never fall back to local MySQL or another database. After validation, it performs only `SELECT VERSION(), DATABASE(), CURRENT_USER()` and closes the connection; it does not run migrations or modify database data. Its success output omits credentials.

#### Rehearsal connection check

Run `npm.cmd run db:test-tidb:rehearsal` from `backend` to check the isolated rehearsal target. It reads only the ignored `backend/.env.tidb.rehearsal.local` file and requires the approved TiDB host, port `4000`, database `our_little_world_rehearsal`, TLS enabled, non-empty credentials, and a readable, valid CA certificate. It rejects the production database, `sys`, local MySQL and inherited environment values; it does not fall back to `.env` or the production TiDB config. The check performs only `SELECT VERSION(), DATABASE(), CURRENT_USER()` followed by `SHOW TABLES`, then closes the connection. It does not run migrations, DDL, DML, seeds, or rollbacks.

### TiDB Cloud migrations

The dedicated production command is `npm.cmd run db:migrate:tidb`. It reads only `backend/.env.tidb.local`; it does not load `.env` or use inherited MySQL settings as fallbacks. Before it can run, it requires the approved TiDB host, port `4000`, database `our_little_world`, `MYSQL_SSL=true`, a non-empty user/password, and a readable PEM CA file. Relative CA paths are resolved from the backend directory. If any value is missing or unexpected, the command fails before opening a database connection. The existing `db:migrate` and `db:rollback` commands continue to load the ordinary `.env` for local development.

#### Safe rehearsal on a separate TiDB database

Use the TiDB Cloud SQL Editor or another approved administrative workflow to create a separate rehearsal database. Do not use the production database or `sys`:

```sql
CREATE DATABASE our_little_world_rehearsal;
```

Before rehearsal, verify that it contains no base tables:

```sql
SELECT COUNT(*) AS base_table_count
FROM information_schema.tables
WHERE table_schema = 'our_little_world_rehearsal'
  AND table_type = 'BASE TABLE';
```

Proceed only when the result is `0`. The rehearsal migration runner will create `schema_migrations` and apply the same migration files as the production command; check emptiness before running it. After a partial failure, stop and reconcile manually rather than treating the database as empty or blindly retrying.

Create a separate ignored local file at `backend/.env.tidb.rehearsal.local` using the verified TiDB host, port `4000`, TLS settings and CA path. Put credentials there locally; do not edit or reuse the production database setting in `backend/.env.tidb.local`. Set `MYSQL_DATABASE=our_little_world_rehearsal`. The rehearsal command reads only this rehearsal file, requires exactly that database name, and rejects production, `sys`, local hosts, unexpected ports, missing credentials, missing TLS or an unreadable/non-PEM CA before the migration runner is imported. Both commands share the same migration runner and files, but each has a fixed database allowlist:

```powershell
npm.cmd run db:migrate:tidb:rehearsal
```

Run this command only after confirming the rehearsal database is empty and the local rehearsal config is correct. It is implemented but has not been run as part of this change.

The TiDB command performs only the `up` direction. Do not point it at the temporary `sys` connection-test database; set `MYSQL_DATABASE=our_little_world` in the ignored local file before migration. Review the migration SQL and take a recoverable snapshot first. Run one migration process at a time; a per-checkout local lock prevents concurrent runs on the same host. A stale lock is not removed automatically: verify no migration is active before removing it.

Migrations run in a transaction where possible, but TiDB/MySQL DDL commits automatically and cannot be rolled back by the surrounding transaction. Migration statements execute individually so a failure reports the migration ID and statement number. A failure after earlier DDL statements can leave schema changes in place without a corresponding `schema_migrations` row. Stop after any failure; inspect the schema, DDL state, and migration records, compare them with the SQL, and manually reconcile or restore from a known-good snapshot. Do not blindly retry or treat a down migration as automatic recovery. The runner does not drop, reset, or repair objects automatically.

Migrations 007 and 008 both mark every user present when each migration runs as a legacy account and verified, and fill missing verification/provider metadata. The authentication code creates password registrations with `email_verified=0` and verifies them only after a valid OTP; Google accounts are created verified from Google's verified-email claim. No stable cutoff or other safe discriminator for pre-feature legacy accounts is recorded in the migrations or repository history. Therefore 007/008 remain unchanged, but their broad updates are unsafe for a populated database if pending registrations might exist. On a truly empty database migrated before the app accepts registrations, both updates affect zero rows. Reassess this data migration using deployment/account history before any populated upgrade.

Rollback the latest migration:

```powershell
npm.cmd run db:rollback
```

Seed command:

```powershell
npm.cmd run db:seed
```

The seed intentionally creates no accounts. Accounts should be created through the registration API.

## API

- `GET /api/health`
- `GET /api/auth/csrf`
- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/me`

Register and login require the CSRF token header `X-CSRF-Token`. The frontend obtains it from `/api/auth/csrf` and sends it with credentials.

## Tests

The default test run is database-free; database integration tests are skipped unless explicitly enabled. To enable them, start the backend against the rehearsal database and Redis with `NODE_ENV=development`, `LOCAL_TEST_MODE=isolated`, and the rehearsal-only Turnstile mock enabled. Then set the exact rehearsal database name and a loopback API URL:

```powershell
cd C:\Users\maste\Desktop\code\backend
$env:TEST_DATABASE = "our_little_world_rehearsal"
$env:TEST_API_BASE = "http://127.0.0.1:3001"
npm.cmd test
Remove-Item Env:TEST_DATABASE
Remove-Item Env:TEST_API_BASE
```

The integration tests first require `/api/health` to confirm the running backend is configured for `our_little_world_rehearsal`, and `/api/auth/turnstile/config` to confirm the local mock is active; otherwise they skip. This prevents the suite from attempting real Cloudflare Siteverify. They exercise real registration and website operations, so run them only against the isolated rehearsal instance. Test accounts may remain afterward. Do not run them against production or a database containing user data.

## Frontend

The existing frontend uses `meta[name="api-base"]` in `index.html`. Development defaults to `http://127.0.0.1:3001`. For same-origin deployment, set that meta value to an empty string or remove it.

---

## Production Deployment Guide (Render + TiDB + R2 + Cloudflare Worker)

### 1. Required Render Environment Variables (`our-little-world-api`)
All variable names below are verified directly against `backend/src/config/env.js`:

- **Server & Runtime**
  - `NODE_ENV=production`
  - `HOST=0.0.0.0`
  - `PORT` (injected automatically by Render)
- **Database (TiDB)**
  - `MYSQL_HOST` (e.g. `gateway01.ap-southeast-1.prod.aws.tidbcloud.com`)
  - `MYSQL_PORT=4000`
  - `MYSQL_DATABASE=our_little_world`
  - `MYSQL_USER`
  - `MYSQL_PASSWORD`
  - `MYSQL_SSL=true`
  - `MYSQL_SSL_CA=./certs/isrgrootx1.pem`
- **Redis (Render Key Value)**
  - `REDIS_URL` (linked via `fromService` from `our-little-world-redis` `connectionString`; must start with `redis://` or `rediss://`, never localhost)
- **Cloudflare R2 (Persistent Media Storage)**
  - `STORAGE_DRIVER=r2`
  - `R2_ACCOUNT_ID` (from Cloudflare R2 dashboard; used to build `https://<accountId>.r2.cloudflarestorage.com`, or set `R2_ENDPOINT` explicitly)
  - `R2_BUCKET` (private bucket name)
  - `R2_ACCESS_KEY_ID`
  - `R2_SECRET_ACCESS_KEY`
  - `MAX_MEDIA_BYTES` (optional override; defaults to `26214400` / 25 MB)
- **Authentication & Sessions**
  - `SESSION_SECRET` (long random secret; production fails closed if unset or default)
  - `SESSION_COOKIE_NAME` (optional; default `olw_session`)
  - `SESSION_TTL_SECONDS` (optional; default `1209600`)
  - `CSRF_COOKIE_NAME` (optional; default `olw_csrf`)
  - `GOOGLE_CLIENT_ID` (optional; for Google Sign-In)
- **Rate Limits (Optional Overrides)**
  - `LOGIN_RATE_LIMIT_WINDOW_SECONDS` (default `900`), `LOGIN_RATE_LIMIT_MAX` (default `10`)
  - `FEEDBACK_RATE_LIMIT_WINDOW_SECONDS` (default `3600`), `FEEDBACK_RATE_LIMIT_MAX` (default `5`)
- **Email / OTP (Resend)**
  - `EMAIL_PROVIDER=resend`
  - `RESEND_API_KEY`
  - `EMAIL_FROM`
- **Turnstile**
  - `TURNSTILE_SITE_KEY`
  - `TURNSTILE_SECRET_KEY`
  - *(Never set `LOCAL_TEST_MODE` or `TURNSTILE_LOCAL_MOCK` in production.)*
- **Frontend Origins & CORS**
  - `FRONTEND_ORIGIN` (e.g. `https://your-domain.com`)
  - `FRONTEND_URL` (same `https://` frontend URL)
  - `APP_URL` (your `https://` Render backend URL)
  - `ALLOWED_FRONTEND_ORIGINS` (comma-separated allowed `https://` origins)

### 2. Cloudflare R2 Setup
1. In Cloudflare Dashboard → **R2 Object Storage**, create a **private** bucket (do **not** enable public `r2.dev` access; all media is streamed through authenticated/visibility-checked backend routes `/api/media/:mediaId` and `/api/public/media/:mediaId`).
2. Under **Manage R2 API Tokens**, create an API token with **Object Read & Write** permission scoped to that bucket.
3. Copy **Account ID**, **Access Key ID**, and **Secret Access Key** into Render's `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, and `R2_SECRET_ACCESS_KEY` along with `R2_BUCKET` and `STORAGE_DRIVER=r2`.
4. Redeploy `our-little-world-api` and confirm `GET /api/health/ready` reports `"storageDriver": "r2"`.

### 3. Cloudflare Worker Setup (`wrangler.jsonc` + `worker.mjs`)
1. Build the static frontend: `node scripts/build-dist.mjs` (outputs `dist/`).
2. In Cloudflare Workers Dashboard (or Wrangler secret/var), set `API_ORIGIN` to your exact `https://` Render backend origin (for example `https://our-little-world-api.onrender.com`, with **no** trailing path or query).
3. Deploy with `npx wrangler deploy`. Static pages/assets are served from `dist/` (`ASSETS` binding with `not_found_handling: "404-page"`), and all `/api/*` requests are proxied to `API_ORIGIN` with headers, cookies, and request bodies preserved.
4. `wrangler.jsonc` configures a Cloudflare Worker rate-limit binding for feedback bursts (15 requests per IP per 60 seconds) before they reach the API. Its `namespace_id` must be a positive integer unique within your Cloudflare account; choose a different unused value if `1001` is already taken. The backend independently enforces the stricter Redis-backed feedback limit (5 per hour by default), Turnstile verification, and schema validation. Cloudflare Worker rate limits are approximate per data center and do not guarantee protection from volumetric DDoS; keep Cloudflare's network-level DDoS protections enabled and configure WAF/rate-limiting rules for broader API traffic.

### 4. Production TiDB Migration Execution (Run Only After Explicit Approval)
1. Confirm `backend/.env.tidb.local` points to `MYSQL_DATABASE=our_little_world` with `MYSQL_SSL=true` and `MYSQL_SSL_CA=./certs/isrgrootx1.pem`.
2. Verify read-only connectivity first:
   ```powershell
   cd backend
   npm.cmd run db:test-tidb
   ```
3. Run migrations once (applies `001` through `011` in order):
   ```powershell
   npm.cmd run db:migrate:tidb
   ```
4. Verify all 10 migrations appear in `schema_migrations` and all application tables exist before opening traffic.
