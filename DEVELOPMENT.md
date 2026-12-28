# Our Little World — Development Guide

Welcome! This guide explains how to fork, run, customize, test, and deploy your own copy of **Our Little World**.

Original repository: [https://github.com/ADI2NOOB4U/ourlittleworld](https://github.com/ADI2NOOB4U/ourlittleworld)

---

## A. Project Introduction

Our Little World is a romantic website creation platform where creators build, customize, preview, and share interactive keepsake websites featuring love letters, memory timelines, photo galleries, music playlists, games, private/guest passcode gates, and a 40-effect Animation Studio.

### Architecture & Key Directories

- **Frontend (vanilla HTML, CSS, ES modules — no framework build step required)**:
  - `index.html` — Main platform landing page, creator auth modal, creator dashboard, editor studio drawer, and recipient website shell.
  - `js/app.js` — Main website renderer, public/preview/editor routing, save API helper, and guest passcode card display.
  - `js/auth.js` — Registration, OTP verification, login, logout, password reset, Google Sign-In, CSRF caching/retry, and creator dashboard.
  - `js/editor.js` — Website creator studio (identity, home, story, memories, music, love letter, dates, appearance, Animation Studio, games, surprises, privacy/guest access, settings).
  - `frontend/js/cinematic-effects.js` & `frontend/css/cinematic-effects.css` — 40 reusable effects across 4 categories, 3 performance profiles (`low`, `balanced`, `cinematic`), and 2D/3D depth controls.
  - `frontend/js/turnstile.js` — Cloudflare Turnstile widget loader with retry and visible fallback errors.
  - `frontend/js/storage.js` — Media upload/retrieval helpers and local recovery drafts.
  - `frontend/js/scroll-film.js` & `frontend/js/landing.js` — Scroll-controlled hero film and landing page interactions.
  - `frontend/data/content.js` — Default website schema, themes, templates, and `normalizeWebsiteConfig()`.
  - `scripts/build-dist.mjs` — Repeatable static frontend builder reading from `frontend/` and outputting `dist/`.
  - `scripts/dev-proxy.mjs` — Local same-origin dev proxy serving `frontend/` on `127.0.0.1:8765` and forwarding `/api/*` to `127.0.0.1:3001`.
  - `worker/worker.mjs` & `wrangler.jsonc` — Cloudflare Worker serving `dist/` and proxying `/api/*` to `env.API_ORIGIN`.
- **Backend (`backend/`, Node.js + Express 5)**:
  - `backend/src/server.js` — Express server, Helmet CSP, CORS, CSRF, `/api/health`, `/api/health/ready`, and graceful shutdown.
  - `backend/src/config/` — `env.js`, `database.js`, `mysqlTls.js`, `redis.js`.
  - `backend/src/routes/`, `controllers/`, `models/`, `services/`, `middleware/` — Auth, websites, media, photos, tracks, page music assignments, feedback, Turnstile, Resend email, and rate limiting.
  - `backend/src/services/mediaStorageService.js` — Pluggable storage adapters: `local`, `r2` (Cloudflare R2), and `s3`/`b2` (Backblaze B2 / S3-compatible with presigned URLs).
  - `backend/database/migrations/` — Sequential SQL migrations (`001`–`011`).
  - `backend/tests/` — Node built-in test runner (`node --test`).

---

## B. Fork the Project

1. Open [https://github.com/ADI2NOOB4U/ourlittleworld](https://github.com/ADI2NOOB4U/ourlittleworld) on GitHub.
2. Click **Fork** in the top-right corner.
3. Select your GitHub account to create your own forked repository automatically (you do not need to create a separate empty repo first).
4. Clone your fork locally:

```bash
git clone https://github.com/<YOUR_USERNAME>/ourlittleworld.git
cd ourlittleworld
```

If you prefer a completely independent repository instead of maintaining a fork, create a new empty repository on your account, update `origin` to it (`git remote set-url origin https://github.com/<YOUR_USERNAME>/<YOUR_REPO>.git`), and push your branch.

---

## C. Configure Git Remotes

Verify your current remotes:

```bash
git remote -v
```

Add the original repository as `upstream`:

```bash
git remote add upstream https://github.com/ADI2NOOB4U/ourlittleworld.git
```

- `origin` = your own fork.
- `upstream` = original Our Little World repository.

Fetch updates and work on a feature branch:

```bash
git fetch upstream
git checkout -b feature/my-customization
```

Keep your branch synchronized with `upstream` safely (avoid force-pushing shared branches):

```bash
git fetch upstream
git merge upstream/main
```

Push your feature branch and open a pull request:

```bash
git push -u origin feature/my-customization
```

---

## D. Installation & Local Commands

### Requirements
- **Node.js** (modern LTS with ESM and `node --test` support)
- **MySQL 8.4** or **TiDB** (local Docker or your own cloud instance)
- **Redis 7+** (local Docker or your own managed instance)

### Install Backend Dependencies
```bash
cd backend
npm install
```

### Actual Project Scripts
- **Frontend local same-origin proxy** (from repo root): `node scripts/dev-proxy.mjs` (serves `http://127.0.0.1:8765`, proxies `/api/*` to `http://127.0.0.1:3001`)
- **Frontend production build** (from repo root): `node scripts/build-dist.mjs` (outputs `dist/`)
- **Backend development server** (from `backend/`): `npm run dev`
- **Backend production start** (from `backend/`): `npm start`
- **Backend & frontend unit tests** (from `backend/`): `npm test`
- **Local database migrate / rollback / seed** (from `backend/`): `npm run db:migrate`, `npm run db:rollback`, `npm run db:seed`
- **TiDB connection check / migrate** (from `backend/`): `npm run db:test-tidb`, `npm run db:migrate:tidb` (and rehearsal equivalents `:rehearsal`)

---

## E. Environment Configuration

Copy `backend/.env.example` (or `backend/.env.production.example`) to `backend/.env` locally. **Never commit `.env` files or reuse someone else's credentials.**

Create your own accounts and values for:

| Category | Variables | Purpose |
| --- | --- | --- |
| **Runtime** | `NODE_ENV`, `HOST`, `PORT` | Runtime mode and bind address (`0.0.0.0` in production) |
| **Database** | `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_SSL`, `MYSQL_SSL_CA` | Your own MySQL or TiDB database (TLS required in cloud) |
| **Redis** | `REDIS_URL` (or `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD`) | Your own Redis instance for sessions, OTP cooldowns, and rate limiting (`redis://` or `rediss://`) |
| **Storage** | `STORAGE_DRIVER` (`local`, `s3`/`b2`, or `r2`) | Media storage adapter |
| **S3 / Backblaze B2** | `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Required when `STORAGE_DRIVER=s3` (or `b2`) |
| **Cloudflare R2** | `R2_ACCOUNT_ID` (or `R2_ENDPOINT`), `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | Required when `STORAGE_DRIVER=r2` |
| **Security & Sessions** | `SESSION_SECRET`, `SESSION_COOKIE_NAME`, `SESSION_TTL_SECONDS`, `CSRF_COOKIE_NAME` | Session signing and cookie settings |
| **Rate Limits** | `LOGIN_RATE_LIMIT_WINDOW_SECONDS`, `LOGIN_RATE_LIMIT_MAX`, `FEEDBACK_RATE_LIMIT_WINDOW_SECONDS`, `FEEDBACK_RATE_LIMIT_MAX` | Optional overrides |
| **Email / OTP** | `EMAIL_PROVIDER`, `RESEND_API_KEY`, `EMAIL_FROM` | Transactional OTP and password reset delivery |
| **Turnstile** | `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | Your own Cloudflare Turnstile widget keys |
| **Google OAuth** | `GOOGLE_CLIENT_ID` | Optional Google Sign-In |
| **Origins** | `FRONTEND_ORIGIN`, `FRONTEND_URL`, `APP_URL`, `ALLOWED_FRONTEND_ORIGINS` | Your own frontend/backend HTTPS origins for CORS and email links |

---

## F. Customization Guide

- **Branding, Landing Page & Footer**: `index.html`, `css/platform.css`, `js/landing.js`, `js/public-pages.js`.
- **Colors, Themes & Typography**: `data/content.js` (`themePresets`), `css/base.css`, `css/layout.css`.
- **Website Templates & Default Content**: `data/content.js`, `js/creator-template.js`.
- **Website Editor UI**: `js/editor.js` (`EDITOR_GROUPS`, `RENDERERS`).
- **40 Animation Effects & 3D Mode**: `js/cinematic-effects.js` (`EFFECT_CATEGORIES`, `EFFECT_CATALOG`, `DEFAULT_CINEMATIC_CONFIG`, `createCinematicEngine`) and `css/cinematic-effects.css`.
- **Preview & Public Experience**: `js/app.js`, `index.html`.
- **Authentication UI**: `js/auth.js`, `js/turnstile.js`.
- **Media Storage**: `backend/src/services/mediaStorageService.js`, `backend/src/controllers/mediaController.js`.

---

## G. Testing and Quality

1. Run the test suite:
   ```bash
   cd backend && npm test
   ```
2. Build production frontend assets:
   ```bash
   node scripts/build-dist.mjs
   ```
3. Check JavaScript syntax on modified files:
   ```bash
   node --check js/app.js
   ```
4. Review your diff before committing:
   ```bash
   git diff --check
   git status
   ```
5. Manually test registration/OTP, login, save & recovery drafts, custom website preview (`?mode=preview&websiteId=<id>`), publishing, guest passcode display, and media upload/deletion against your own isolated test database.

---

## H. Deployment

Deploy your own copy using **your own** infrastructure accounts (never connect to the original owner's databases, Redis, storage buckets, or API keys):

1. **Backend**: Deploy `backend/` on your Node host (e.g., Render using your customized `render.yaml`, with `HOST=0.0.0.0`, `healthCheckPath: /api/health/ready`, and your own database, Redis, storage, email, and Turnstile environment variables).
2. **Database**: Run migrations on your own database before opening traffic.
3. **Frontend**: Build `dist/` (`node scripts/build-dist.mjs`), configure `API_ORIGIN` to your own `https://` backend origin in your Cloudflare Worker, and deploy with `npx wrangler deploy`.

---

## I. Contribution Guidelines

- Create a dedicated feature branch from `main`.
- Keep commits focused with clear, descriptive messages.
- Add or update regression tests for behavior changes.
- Verify `npm test`, `node scripts/build-dist.mjs`, and `git diff --check` before opening a pull request.
- Report security vulnerabilities privately to the repository owner rather than opening a public issue with exploit details.

---

## J. Licensing

This repository currently does **not** include a `LICENSE` file.

Public visibility on GitHub does **not** automatically grant general open-source reuse, redistribution, or commercial rights. If you want to reuse, redistribute, or publish a derivative of this project beyond personal learning, please contact the repository owner for explicit permission.
