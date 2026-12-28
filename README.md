# Our Little World

**Our Little World** is a private romantic keepsake website studio built with vanilla HTML/CSS/JS, a Cloudflare Worker edge proxy, and a Node.js + Express 5 backend backed by TiDB (MySQL), Redis, and Backblaze B2 (S3-compatible) media storage.

Live frontend: <https://ourlittleworld.adityasam2007.workers.dev>

[Development guide](DEVELOPMENT.md) · [Backend setup](docs/setup/BACKEND_SETUP.md)

---

## Architecture & Repository Layout

```text
ourlittleworld/
  frontend/       Static HTML pages, CSS, vanilla ES modules, data, and public assets
  worker/         Cloudflare Worker (worker.mjs) serving dist/ and proxying /api/*
  backend/        Express 5 API, auth, Redis sessions/rate limits, TiDB models, tests
  scripts/        Static build (build-dist.mjs) and local same-origin dev proxy
  docs/           Setup guides, PRD, and audit artifacts
  dist/           Generated static production output (excluded from git)
```

---

## Key Security & Storage Behavior

- **Authentication & Registration:** Signup creates an unverified account and sends a 6-digit email verification code via Resend; an authenticated session is issued only after email verification (or Google Sign-In). Duplicate-email signups return a neutral response without revealing registered accounts.
- **Sessions & Password Reset:** HttpOnly `SameSite` session cookies backed by Redis. Password resets revoke all active sessions for that user across devices.
- **Request Body Limits:** Global `express.json({ limit: '100kb' })` protects public/unauthenticated routes; larger payloads (`2mb` website saves, `40mb` media uploads) are scoped strictly behind `requireAuth` and a 100 MB per-user storage quota.
- **Media Storage (`STORAGE_DRIVER`):**
  - **Production (`s3` / Backblaze B2):** Private Backblaze B2 bucket via S3-compatible API (`S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`). Locked websites gate public media behind scoped Redis unlock cookies (`Cache-Control: private, no-store`).
  - **Development (`local`):** Local disk adapter under `backend/uploads/`.
- **Operator Health Checks:** `/api/health` returns `{ status }` for uptime checks; `/api/health/ready` verifies MySQL and Redis connectivity before accepting traffic.

---

## Local Development

```bash
# 1. Build static frontend into dist/
node scripts/build-dist.mjs

# 2. Run backend tests (from backend/)
cd backend && npm test

# 3. Start backend & same-origin dev proxy (separate terminals)
cd backend && npm run dev
node scripts/dev-proxy.mjs
```

---

## Verified Environment Variables

| Variable | Purpose | Required when | Secret? |
| --- | --- | --- | --- |
| `NODE_ENV` | Runtime mode (`development` / `production`) | Always | No |
| `HOST` / `PORT` | Backend bind address and port | Production (`0.0.0.0`) | No |
| `API_ORIGIN` | HTTPS backend origin for Cloudflare Worker `/api/*` proxy | Worker deployment | No |
| `FRONTEND_ORIGIN` / `FRONTEND_URL` / `APP_URL` / `ALLOWED_FRONTEND_ORIGINS` | Allowed CORS origins and canonical app URLs | Always | No |
| `MYSQL_HOST` / `MYSQL_PORT` / `MYSQL_DATABASE` / `MYSQL_USER` / `MYSQL_PASSWORD` / `MYSQL_SSL` / `MYSQL_SSL_CA` | TiDB / MySQL database connection & TLS CA | Always | `MYSQL_PASSWORD` |
| `REDIS_URL` (or `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD`) | Redis URL for sessions, OTPs, rate limits, and unlock tokens | Always (`REDIS_URL` in prod) | Yes |
| `SESSION_SECRET` | Session signing secret | Production | Yes |
| `STORAGE_DRIVER` | `local`, `s3` (Backblaze B2), or `r2` | Always | No |
| `S3_ENDPOINT` / `S3_REGION` / `S3_BUCKET` / `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY` | Backblaze B2 S3-compatible media storage | `STORAGE_DRIVER=s3` | Keys: Yes |
| `TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` | Cloudflare Turnstile bot verification | Production | Secret key: Yes |
| `RESEND_API_KEY` / `EMAIL_FROM` | Transactional email OTP & password reset delivery | Email flows | `RESEND_API_KEY` |
| `GOOGLE_CLIENT_ID` | Optional Google Sign-In OAuth client ID | Google Sign-In | No |

---

## Legal, Licensing & Contact

- **License:** Proprietary — see [LICENSE](LICENSE). `Copyright (c) 2026 AMIGO. All rights reserved.`
- **Policies (drafts pending legal review):** [Privacy Policy](frontend/privacy.html) · [Terms of Service](frontend/terms.html) · [Content Rules &amp; Takedown](frontend/content-rules.html)
- **Security &amp; Abuse Contact:** *[Owner input required — configure a verified, monitored contact inbox before broader public launch]*
