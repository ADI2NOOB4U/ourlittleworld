# Our Little World — Local Development & Environment Variables

See also [DEVELOPMENT.md](../DEVELOPMENT.md) and [docs/setup/BACKEND_SETUP.md](setup/BACKEND_SETUP.md).

## Prerequisites

- Node.js 20+
- Local MySQL/TiDB and Redis (or Docker Compose in `backend/`)

## Quick Start

### Windows PowerShell

```powershell
# 1. Build static frontend into dist/
node scripts/build-dist.mjs

# 2. Install & run backend tests
Set-Location backend
npm.cmd install
npm.cmd test

# 3. Start backend & same-origin dev proxy (separate terminals)
npm.cmd run dev
# Terminal 2 (from repo root):
node scripts/dev-proxy.mjs
```

### Linux / macOS

```bash
# 1. Build static frontend into dist/
node scripts/build-dist.mjs

# 2. Install & run backend tests
cd backend && npm install && npm test

# 3. Start backend & same-origin dev proxy (separate terminals)
cd backend && npm run dev
# Terminal 2 (from repo root):
node scripts/dev-proxy.mjs
```

## Verified Environment Variables

Never commit `.env` files, API keys, passwords, tokens, or credentials.

| Variable | Purpose | Required when | Secret? |
| --- | --- | --- | --- |
| `NODE_ENV` | Runtime mode (`development` / `production`) | Always | No |
| `HOST` / `PORT` | Backend bind address and port | Production (`0.0.0.0`) | No |
| `API_ORIGIN` | HTTPS backend origin for Cloudflare Worker `/api/*` proxy | Worker deployment | No |
| `FRONTEND_ORIGIN` / `FRONTEND_URL` / `APP_URL` / `ALLOWED_FRONTEND_ORIGINS` | Allowed CORS origins and canonical app URLs | Always | No |
| `MYSQL_HOST` / `MYSQL_PORT` / `MYSQL_DATABASE` / `MYSQL_USER` / `MYSQL_PASSWORD` / `MYSQL_SSL` / `MYSQL_SSL_CA` | TiDB / MySQL connection & TLS CA | Always | `MYSQL_PASSWORD` |
| `REDIS_URL` (or `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD`) | Redis connection for sessions, OTPs, rate limits, unlock tokens | Always (`REDIS_URL` in prod) | Yes |
| `SESSION_SECRET` | Session signing secret | Production | Yes |
| `ADMIN_EMAILS` | Comma-separated verified emails allowed to access `/api/admin/*` | Admin Console | No (keep private) |
| `STORAGE_DRIVER` | `local`, `s3` (Backblaze B2), or `r2` | Always | No |
| `S3_ENDPOINT` / `S3_REGION` / `S3_BUCKET` / `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY` | Backblaze B2 S3-compatible private bucket | `STORAGE_DRIVER=s3` | Keys: Yes |
| `TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` | Cloudflare Turnstile bot verification | Production | Secret key: Yes |
| `RESEND_API_KEY` / `EMAIL_FROM` | Transactional OTP & password reset email delivery | Email flows | `RESEND_API_KEY` |
| `GOOGLE_CLIENT_ID` | Optional Google Sign-In OAuth client ID | Google Sign-In | No |
