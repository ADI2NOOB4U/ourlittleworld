<div align="center">

<img src="frontend/assets/social/share-og-1200x630.png" alt="Our Little World: make a little world for someone you love" width="100%">

# Our Little World

### *Every love story deserves its own little world.*

**Create. Personalize. Share a little world of your own.**

A mobile-first studio for romantic keepsake websites: wax-sealed letters, memory timelines,<br>
soundtracks, games and hand-built animation, written in vanilla HTML, CSS and JavaScript.

[![Stars](https://img.shields.io/github/stars/ADI2NOOB4U/ourlittleworld?style=flat-square&color=8e3b4f&labelColor=1d131b)](https://github.com/ADI2NOOB4U/ourlittleworld/stargazers)
[![Forks](https://img.shields.io/github/forks/ADI2NOOB4U/ourlittleworld?style=flat-square&color=8e3b4f&labelColor=1d131b)](https://github.com/ADI2NOOB4U/ourlittleworld/forks)
[![Issues](https://img.shields.io/github/issues/ADI2NOOB4U/ourlittleworld?style=flat-square&color=b55d6e&labelColor=1d131b)](https://github.com/ADI2NOOB4U/ourlittleworld/issues)
[![Pull requests](https://img.shields.io/github/issues-pr/ADI2NOOB4U/ourlittleworld?style=flat-square&color=b55d6e&labelColor=1d131b)](https://github.com/ADI2NOOB4U/ourlittleworld/pulls)
[![Last commit](https://img.shields.io/github/last-commit/ADI2NOOB4U/ourlittleworld?style=flat-square&color=d99aa8&labelColor=1d131b)](https://github.com/ADI2NOOB4U/ourlittleworld/commits)

![JavaScript](https://img.shields.io/badge/JavaScript-ES_modules-e8c4a2?style=flat-square&logo=javascript&logoColor=e8c4a2&labelColor=1d131b)
![Node.js](https://img.shields.io/badge/Node.js-Express_5-e8c4a2?style=flat-square&logo=nodedotjs&logoColor=e8c4a2&labelColor=1d131b)
![MySQL](https://img.shields.io/badge/MySQL-8.4-e8c4a2?style=flat-square&logo=mysql&logoColor=e8c4a2&labelColor=1d131b)
![Redis](https://img.shields.io/badge/Redis-7-e8c4a2?style=flat-square&logo=redis&logoColor=e8c4a2&labelColor=1d131b)
![Bilingual](https://img.shields.io/badge/Languages-English_%7C_%E0%A4%B9%E0%A4%BF%E0%A4%A8%E0%A5%8D%E0%A4%A6%E0%A5%80-d99aa8?style=flat-square&labelColor=1d131b)

**[Live demo](#live-application)** · **[Features](#features)** · **[Animation engine](#the-animation-engine--small-interactions-big-feelings)** · **[Architecture](#architecture)** · **[Quick start](#getting-started)**

</div>

---

## Contents

- [Live application](#live-application)
- [Overview](#overview)
- [Features](#features)
- [The animation engine](#the-animation-engine--small-interactions-big-feelings)
- [Architecture](#architecture)
- [Project structure](#project-structure)
- [Technology stack](#technology-stack)
- [Getting started](#getting-started)
- [API and database](#api-and-database)
- [Security and privacy](#security-and-privacy)
- [Engineering highlights](#engineering-highlights)
- [Contributing](#contributing)
- [Technical Documentation](#technical-documentation)
- [License and acknowledgements](#license-and-acknowledgements)

---

## Live application

| | |
|---|---|
| **Live demo & website** | [https://ourlittleworld.adityasam2007.workers.dev](https://ourlittleworld.adityasam2007.workers.dev) |
| **Backend API health** | [https://ourlittleworld-api.onrender.com/api/health](https://ourlittleworld-api.onrender.com/api/health) |
| **Screenshots** | [`frontend/assets/screenshots/`](frontend/assets/screenshots/) |

### Preview

<p align="center">
  <img src="frontend/assets/screenshots/homepage.png" alt="Our Little World landing page" width="49%">
  <img src="frontend/assets/screenshots/creator-dashboard.png" alt="Creator dashboard" width="49%">
  <img src="frontend/assets/screenshots/website-editor.png" alt="Creator Studio website editor" width="49%">
  <img src="frontend/assets/screenshots/recipient-experience.png" alt="Recipient experience" width="49%">
  <img src="frontend/assets/screenshots/recipient-entry.png" alt="Recipient entry passcode screen" width="49%">
  <img src="frontend/assets/screenshots/memories-scrapbook-lights.png" alt="Memories in Scrapbook Clips and Diwali Lights format" width="49%">
  <img src="frontend/assets/screenshots/proposal-certificate-sign.png" alt="Rose Proposal certificate with fingerprint stamp and interactive recipient signature" width="49%">
  <img src="frontend/assets/screenshots/mobile-homepage.png" alt="Landing page mobile view" width="24%">
  <img src="frontend/assets/screenshots/starlit-home-mobile.png" alt="Starlit Sapphire and Gold theme on mobile" width="24%">
  <img src="frontend/assets/screenshots/starlit-story-cards.png" alt="Our Story Starlit Story Cards illustrated option" width="24%">
  <img src="frontend/assets/screenshots/memories-string-lights.png" alt="Memories String Lights Starlit Polaroids option" width="24%">
</p>

---

## Overview

A love letter in a chat thread gets buried. **Our Little World** gives it a dedicated keepsake home: a private, customizable website crafted for two without writing code.

**For** anyone preparing an anniversary, birthday, proposal, long-distance keepsake, or just-because surprise.

**How it works today**

1. Create or sign in to an account (Email + OTP / Password Reset or Google Sign-In, protected by Cloudflare Turnstile).
2. Choose a template & theme in **Creator Studio**, customize chapters, photos, voice notes, music, love letters, and surprises with autosave.
3. Publish privately to a live hosted link (`?public=<slug>`) + ISO QR code or portable link (`?w=`), protected with an optional secret word and guest passcode.

> [!IMPORTANT]
> **Production architecture:** Served on **Cloudflare Workers** (`dist/` built via `node scripts/build-dist.mjs`, proxying `/api/*`) backed by a **Render Express 5 API**, **TiDB Cloud** database, **Redis** sessions/rate limits/unlock tokens, private **Backblaze B2** media storage (`STORAGE_DRIVER`), and **Resend** transactional email. Ordinary uploaded images follow a 10-day retention policy; handwritten letter keepsakes and voice notes are exempt until deleted by the creator. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## Features

<table>
<tr>
<td width="50%" valign="top">

### Creator Studio & Accounts
- Dashboard: create, open, preview, publish, copy URL/QR, rename, duplicate, multi-select delete & bulk delete all websites
- Lazy-loaded **Creator Studio** folders with live preview and server-backed autosave
- Active sessions management, Email OTP verification, Google OAuth, and Password Reset
- JSON export and import plus per-section and whole-site reset
- Dedicated **Admin Console** ([`frontend/admin.html`](frontend/admin.html)) for allowlisted administrators, audit logs & retention inspection

</td>
<td width="50%" valign="top">

### Storytelling, Memories & Keepsakes
- **Love Letter**: wax-sealed envelope, typed message, **handwritten PDF/image pages** (non-expiring), `both` mode, **typed + interactive drawn signature pad**, preview jump, and **3D New Year fireworks** with tap haptics
- **Our Story** (3 display modes): **Classic Timeline**, **Storybook Chapters (Narrative)** with chapter numbers & drop-caps, and **Starlit Story Cards (Illustrated)** with crescent-moon sky, star-dot pills (`place`/mood + date) & dotted arc ornament
- **Memories** (5 layouts + Studio): **Balanced Grid**, **Scrapbook · Clips & Diwali Lights** (clothespins, twine, warm twinkling Diwali bulbs & signed gallery note), **String Lights · Starlit Polaroids** (`STRING 01` cards), **Editorial Feature**, and **Compact Columns**, plus **Photo Mode Studio** (12 layouts incl. Two-Picture Overlay & Custom Photo Creator) & swipeable lightbox
- **Voice Notes & Soundtrack**: up to 3-min private in-browser voice recordings (`MediaRecorder`, zero autoplay), uploaded MP3/M4A/WAV/OGG, HTTPS audio, YouTube/Spotify embeds, section playlists, Jukebox player, and **instant built-in default ambient music** as passcode entry begins
- Relationship day counter, date countdowns & 5-room **Relationship Museum**

</td>
</tr>
<tr>
<td valign="top">

### Play, Surprises & Companion
- **Rose Proposal**: runaway `"No"` button, envelope reveal & printable certificate with **toggleable fingerprint verification stamp** and **interactive Recipient Signature Canvas** so the viewer can sign directly
- **Mini-Games**: Memory Match, Love Quiz, Catch My Heart, and Unscramble (supports keyboard + touch)
- **Interactive Moments**: Flower Garden (50 languages), Heart Burst & Rose, **5-tier Virtual Hug Meter** (keyboard + hold), Secret Scratch Card (keyboard + pointer), Compliments & Just Us
- **Camera & Video**: Pose Recreation camera collage (stays strictly on-device; optional HTTPS reference photo) + MP4 Video Surprise
- **Long-Distance Companion**: in-app Bonus Corner & standalone [`long-distance.html`](frontend/long-distance.html) hub

</td>
<td valign="top">

### Look, Themes, Localization & Sharing
- **4 Color Schemes**: **Deep Wine & Champagne**, **Warm Cream & Dusty Rose**, **Midnight Navy & Soft Blush**, and **Starlit Sapphire & Gold** (`starlit-sapphire`)
- **Customization Studio**: 3 typography pairings, 3 atmospheres, fine-tuned custom accents, ornamental dividers toggle, and **40-effect Animation Studio** + **3D Depth Mode**
- **Bilingual EN / हिन्दी**: instant switcher (`olw_lang`) with `Noto Sans Devanagari` across app, Studio, SEO guides & legal pages
- **Sharing & Privacy**: server-hosted `?public=<slug>` links, scannable ISO/IEC 18004 QR codes, portable `?w=` links, Glass-Break Intro (`tapsRequired`), secret-word entry lock (`bcrypt` + scoped HttpOnly cookie) + optional Guest Passcode
- **Cookie Consent**: shown cleanly on landing/creator pages only (skipped on shared QR / recipient links)

</td>
</tr>
</table>

### Sharing, precisely

| Capability | Status |
|---|---|
| Copy a portable link (`?w=`) | ✅ |
| Same-device live preview | ✅ |
| Export / import website JSON | ✅ |
| Print or save the certificate as PDF | ✅ |
| Download a pose composition (PNG) | ✅ |
| Email invitations, QR codes, WhatsApp or native share sheet, gift cards | ✅ |
| Guest accounts or server-enforced recipient permissions | ✅ |

---

## The animation engine — small interactions, big feelings

No animation library. Every effect uses CSS keyframes, the Web Animations API, SVG, Canvas 2D, `requestAnimationFrame` or the Web Audio API.

| Animation | What happens (trigger) | Technology | Source |
|---|---|---|---|
| **Scroll film** | Landing-page scroll scrubs 180 frames | Canvas, `ImageBitmap`, rAF | [`scroll-film.js`](frontend/js/scroll-film.js) |
| **Wax-seal letter** | Seal pours, stamps; drag or tap to break it | State machine, CSS | [`letter-experience.js`](frontend/js/letter-experience.js) |
| **3D New Year fireworks** | Launches behind Love Letter with tap haptics | Canvas / 3D particles | [`new-year-3d.js`](frontend/js/new-year-3d.js) |
| **Glass-break intro** | Interactive crack lines & shatter shards before entry | Canvas 2D, Web Audio | [`glass-intro.js`](frontend/js/glass-intro.js) |
| **Heart burst and rose** | Three taps burst hearts and grow a rose | DOM particles, SVG, CSS | [`extras.js`](frontend/js/extras.js) |
| **Flower Garden** | 50 petals bloom, each carrying a phrase | Generated SVG, canvas particles | [`flower-garden.js`](frontend/js/flower-garden.js) |
| **Runaway "No"** | Button springs away; occasionally gets punched | rAF spring, inline SVG, CSS | [`proposal.js`](frontend/js/proposal.js) |
| **Envelope and certificate** | "Yes" opens an envelope onto a certificate | Web Animations API | [`proposal.js`](frontend/js/proposal.js) |
| **Thumbprint & signature** | Press and hold stamp; draw recipient signature on canvas | Pointer events, Canvas 2D | [`proposal.js`](frontend/js/proposal.js) |
| **Scrapbook Diwali lights** | Clips & twinkling warm bulbs over tilted Polaroids | CSS keyframes, SVG | [`app.js`](frontend/js/app.js) |
| **Scratch card** | Drag or keyboard toggle to reveal a message | Canvas compositing | [`extras.js`](frontend/js/extras.js) |
| **Hug meter** | Hold pointer or `Space`/`Enter` across 5 tiers | CSS width transition | [`extras.js`](frontend/js/extras.js) |
| **Falling hearts** | Catch hearts, dodge stones | Canvas game loop | [`catch-hearts.js`](frontend/js/catch-hearts.js) |
| **Card flip and match** | Tap pairs of cards | CSS | [`memory-game.js`](frontend/js/memory-game.js) |
| **Entry heartbeat, tab reveals** | Unlocking and changing tabs | Web Animations API | [`motion.js`](frontend/js/motion.js) |
| **Tab transitions** | Changing tabs | View Transitions API, with fallback | [`navigation.js`](frontend/js/navigation.js) |
| **Hero cycle, scroll reveals** | Landing page | Timers, `IntersectionObserver` | [`landing.js`](frontend/js/landing.js) |
| **Synthesized sound** | Chimes, wax cracks, stamps, paper | Web Audio oscillators and noise | [`sfx.js`](frontend/js/sfx.js) |
| **Music crossfade & entry** | Instant WAV default on passcode entry; crossfade per route | `<audio>` WAV Blob & ramp | [`music.js`](frontend/js/music.js) |

### Animation lifecycles

<details open>
<summary><b>Wax-sealed letter</b></summary>

```mermaid
stateDiagram-v2
    direction LR
    [*] --> closed
    closed --> waxPouring
    waxPouring --> stamping
    stamping --> sealed
    sealed --> pulling: drag
    pulling --> sealed: released early
    pulling --> cracked: pulled far enough or tapped
    sealed --> cracked: Enter or Space
    cracked --> opening
    opening --> withdrawing
    withdrawing --> unfolding
    unfolding --> reading
    reading --> resealing: replay
    resealing --> closed
```

Skip and reduced-motion paths lead straight to the readable letter. Pending timers are cleared on leaving the tab.
</details>

<details>
<summary><b>Heart burst to rose</b></summary>

```mermaid
flowchart TD
    A[Tap heart] --> B[Chime and pulse]
    B --> C{Reduced motion?}
    C -- No --> D[Spawn 14 heart spans]
    D --> E[Remove after 860 ms]
    C -- Yes --> F
    B --> F{Third tap?}
    F -- No --> G[Update hint]
    F -- Yes --> H[Show SVG rose]
    H --> I[Stem draws, petals bloom]
    I --> J[Replay resets]
```
</details>

<details>
<summary><b>Proposal and certificate</b></summary>

```mermaid
flowchart TD
    Q[Question] -->|approach or tap No| D[Pick a spot inside the arena, clear of Yes]
    D --> S[Spring toward it each frame]
    D -->|every 3 to 4 tries| P[Glove punch and particle burst]
    P --> S
    Q -->|keyboard No| R[Respectful reply, no chase]
    Q -->|Yes| E[Envelope flap opens]
    E --> C[Certificate]
    C -->|hold 750 ms| T[Thumbprint stamp and thud]
    C --> PR[Print feed, then browser print dialog]
    C -->|replay| Q
```
</details>

<details>
<summary><b>Scratch card</b></summary>

```mermaid
flowchart TD
    A[Paint cover on canvas] --> B[Pointer or touch drag]
    B --> C[Erase circle with destination-out]
    C --> D[Sample alpha channel]
    D --> E{45% cleared?}
    E -- No --> B
    E -- Yes --> F[Wax-crack sound and hide canvas]
    F -->|Reset card| A
```
</details>

<details>
<summary><b>Flower Garden</b></summary>

```mermaid
flowchart TD
    A[Choose flower and palette] --> B[Generate four petal whorls: 16, 14, 12, 8]
    B --> C[Place text along each petal]
    C --> D[Staggered CSS bloom]
    D --> E[Subtitle appears]
    A --> F[Canvas particle loop]
    F --> G{Paused, hidden tab or off screen?}
    G -- Yes --> H[Stop requesting frames]
    G -- No --> F
    D -->|leave tab| I[Clear timers, rAF and observers]
```
</details>

<details>
<summary><b>Scroll film</b></summary>

```mermaid
flowchart TD
    A[Landing page opens] --> B{Reduced motion, Save-Data, 2G or low memory?}
    B -- Yes --> C[Static poster]
    B -- No --> D[Load frame 1 and every 12th frame]
    D --> E[Scroll position picks a target frame]
    E --> F[Ease toward target with rAF]
    F --> G[Draw nearest decoded frame]
    E --> H[Fetch nearby frames]
    H --> I[Bounded bitmap cache, evicted bitmaps closed]
    I --> G
```
</details>

<details>
<summary><b>Synthesized audio</b></summary>

```mermaid
flowchart LR
    A[Interaction] --> B{Muted or unsupported?}
    B -- Yes --> C[Silent]
    B -- No --> D[Create or resume AudioContext]
    D --> E[Oscillator or noise buffer]
    E --> F[Filter and gain envelope]
    F --> G[Speakers]
```
</details>

### Performance and accessibility

- **Reduced motion:** global CSS overrides, plus explicit JavaScript branches for the letter, proposal, hearts, Diwali bulbs, particles, scroll film, landing page, and transitions.
- **Cleanup:** games, proposal, garden, camera, 3D New Year fireworks, and scroll film cancel their timers, frames, listeners, or streams cleanly.
- **Bounded work:** capped particle counts, device-pixel-ratio limits on canvases, lazy-loaded Studio & inactive i18n dictionary, and a bounded bitmap frame cache.
- **Keyboard & touch:** letter seal, petals, card games, quiz, word puzzle, hug meter, scratch card, and catch game are operable via keyboard and touch.
- **Audio:** sound effects use synthesized Web Audio; entry lock provides a lightweight generated WAV melody when unlocked custom songs are pending or omitted, while uploaded audio uses `preload="none"` until played.

---

## Architecture

### System overview

```mermaid
%%{init: {'theme':'base','themeVariables':{'primaryColor':'#f5ebe6','primaryTextColor':'#3d0f1c','primaryBorderColor':'#8e3b4f','lineColor':'#b55d6e'}}}%%
flowchart LR
    U([Creator or recipient]) --> CF
    subgraph Edge
        CF[Cloudflare Workers<br/>dist/ static frontend + /api/* proxy]
    end
    CF --> API
    subgraph Backend
        API[Render Express 5 API] --> MW[CORS, Helmet, CSRF, Turnstile, Zod]
        MW --> SVC[Auth, Websites, Media Retention,<br/>Preview Unlock, Admin Audit]
        SVC --> DB[(TiDB Cloud / MySQL 8.4)]
        SVC --> R[(Redis<br/>sessions, OTP, limits, unlock tokens)]
        SVC --> B2[(Backblaze B2 / Local<br/>private media objects)]
        SVC --> MAIL[Resend<br/>OTP & password reset]
    end
```

### Authentication & verification

Email OTP verification, Google Sign-In, Cloudflare Turnstile checks, server-backed Redis sessions (`HttpOnly` cookies), CSRF token rotation, and password recovery via email OTP are all implemented end-to-end. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/API.md](docs/API.md).

### Creating, saving, and publishing

```mermaid
flowchart TD
    A[Creator] --> B[Pick template & theme]
    B --> C[Creator Studio]
    C -->|AUTOSAVE| LS[(localStorage backup)]
    C -->|PUT /api/websites/:id| DB[(TiDB Cloud draft)]
    C --> D[Live preview]
    C --> E[Publish]
    E -->|POST /api/websites/:id/publish| PUB[Server-hosted ?public=slug + ISO QR]
    E --> SHARE[Or portable ?w= base64url link]
```

### Recipient access & media handling

- **Hosted publishing (`?public=<slug>`):** Unlocked via `/api/public/websites/:slug/unlock` using `bcrypt` passcode verification (or optional Guest Passcode). Issues a website-scoped `HttpOnly` unlock cookie (`olw_wu_<id>`) checked on `/api/public/media/:mediaId` and playlist endpoints.
- **Media storage (`STORAGE_DRIVER`):** Supports private **Backblaze B2** (`b2` / S3-compatible) in production and local storage in development. Uploaded images generate responsive WebP/optimized variants (max 10 MB; 10-day automatic retention). Uploaded MP3/M4A/WAV/OGG audio (max 25 MB), handwritten letter keepsakes (PDF/image), and in-browser WebM/MP4/OGG/WAV voice notes (max 3 min) are stored privately and **exempt** from 10-day image expiry.
- **Portable `?w=` links:** Compact self-contained URL sharing for drafts without server-stored private blobs (see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)).

---

## Project structure

```text
ourlittleworld/
├── frontend/
│   ├── index.html                   # App shell: landing, auth, dashboard, studio, recipient website
│   ├── admin.html                   # Admin Console (users, media retention, login activity, audit logs)
│   ├── long-distance.html           # Standalone Long-Distance Companion hub
│   ├── privacy.html · terms.html · cookies.html · community-guidelines.html · content-rules.html
│   ├── *-website-*.html · digital-love-letters.html · couple-website-inspiration.html
│   ├── css/                         # base.css (4 themes + tokens), layout.css, platform.css, feature CSS
│   ├── js/                          # ES modules: app, auth, editor, music, proposal, letter-experience, etc.
│   ├── data/                        # content.js, bonus-corner-data.js, tracks.js, i18n/{en,hi}.js
│   ├── assets/                      # scroll-film frames, screenshots, social cards, icons
│   └── tests/                       # Frontend unit & regression tests (node --test)
├── backend/
│   ├── src/                         # Express 5 API: config, middleware, routes, controllers, models, services
│   ├── database/                    # SQL migrations (001–016 up/down) & runner
│   └── tests/                       # Backend security, integration, retention & static-build tests
├── worker/ · wrangler.jsonc         # Cloudflare Worker static routing & /api/* proxy
├── scripts/                         # build-dist.mjs & dev rehearsal tooling
├── docs/                            # ARCHITECTURE.md, API.md, LOCAL_DEVELOPMENT.md, TROUBLESHOOTING.md
├── DEVELOPMENT.md · SECURITY.md · LEGAL_READINESS_AUDIT.md
└── docker-compose.yml · render.yaml
```

---

## Technology stack

| Layer | Technology | Role |
|---|---|---|
| Frontend & Edge | Vanilla HTML/CSS/ES modules, Cloudflare Workers (`wrangler.jsonc`) | Responsive UI, built via `node scripts/build-dist.mjs` |
| Typography | Cormorant Garamond, DM Sans, Caveat, Noto Sans Devanagari | English + Hindi editorial & handwritten type system |
| Backend | Node.js 22, Express 5 | REST API (Auth, Websites, Media, Public Unlock, Consent, Admin) |
| Database | TiDB Cloud / MySQL 8.4 (`mysql2` 3) | Users, websites, media metadata, tracks, consents, audit logs |
| Cache & Security | Redis 7 (`ioredis`), `bcryptjs`, `helmet`, `cors`, Turnstile, Zod 4 | Sessions, OTPs, rate limits, scoped unlock tokens, validation |
| Object Storage & Mail | Backblaze B2 (`@aws-sdk/client-s3`), Resend | Private encrypted-at-rest media + automated email delivery |
| Testing | `node:test`, Playwright | Frontend, backend, security & headless Chromium E2E checks |

---

## Getting started

### Prerequisites

- Git
- Node.js 22 (recommended)
- Docker Desktop, **or** local MySQL 8.4 and Redis 7
- Python 3 (or any static file server)

### 1. Clone

```bash
git clone https://github.com/ADI2NOOB4U/ourlittleworld.git
cd ourlittleworld
```

### 2. Start MySQL and Redis

```bash
docker compose up -d mysql redis
docker compose ps
```

Wait until both report healthy. Without Docker, see [Local Development Setup](docs/LOCAL_DEVELOPMENT.md). The passwords in `docker-compose.yml` are development placeholders: change them, and match them in `backend/.env`.

### 3. Configure the backend

```bash
cp backend/.env.example backend/.env          # macOS / Linux
```

```powershell
Copy-Item backend/.env.example backend/.env   # Windows PowerShell
```

Edit `backend/.env` and set your own database password and a long random `SESSION_SECRET`.

### 4. Install, migrate, run

```bash
cd backend
npm install
npm run db:migrate
npm run dev
```

On PowerShell, use `npm.cmd` if script execution blocks `npm`.

### 5. Check health

Open <http://127.0.0.1:3001/api/health>. Expected:

```json
{ "status": "ok", "mysql": "ok", "redis": "ok" }
```

> [!WARNING]
> Do this once after **every backend start**, before signing up or logging in. The health check opens the Redis connection; without it the first auth request can fail with a 500.

### 6. Build and serve the frontend

In a second terminal, from the repository root:

```bash
node scripts/build-dist.mjs
npx wrangler dev
```

Or preview the built static `dist/` directory locally (`node scripts/build-dist.mjs` copies `frontend/` cleanly and bundles Worker routing). See [docs/LOCAL_DEVELOPMENT.md](docs/LOCAL_DEVELOPMENT.md) for Windows PowerShell and Turnstile/rehearsal options.

### Tests

```bash
node --test frontend/tests/*.test.js
cd backend && npm test
```

The backend integration tests gracefully skip unless live MySQL and Redis instances are reachable.

### Deploying

Push to `main` runs GitHub Actions CI (`.github/workflows/ci.yml`), while `node scripts/build-dist.mjs` + `npx wrangler deploy` deploys the frontend Worker (`wrangler.jsonc`) and Render deploys `backend/` (`render.yaml`).

<details>
<summary><b>Troubleshooting</b></summary>

| Symptom | Likely cause and fix |
|---|---|
| First sign-up or login is slow or times out | Render cold start (~3s+ shows a localized connecting message; wait briefly or open `/api/health`) |
| "Cannot reach the account server" | Backend not running, or wrong `api-base` |
| Origin errors | Add the frontend origin to `ALLOWED_FRONTEND_ORIGINS` |
| Signed out right after login | Mixed `localhost` and `127.0.0.1`, or third-party cookie/CORS blocking without Worker `/api/*` proxy |
| "Invalid or missing CSRF token" after a long session | Reload the page; client retries CSRF fetch once automatically |
| Health shows `degraded` | Check `docker compose ps` and `backend/.env` values |
| 503 on Admin retention cleanup | Run pending database migrations (`001`–`016`, specifically `015` before retention cleanup) |

</details>

---

## API and database

Full endpoint contracts and schema details are documented in [docs/API.md](docs/API.md) and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md):

| Route Group | Base Path | Purpose |
|---|---|---|
| **Auth** | `/api/auth/*` | CSRF, registration, OTP verification, Google Sign-In, login, logout, password reset, session listing |
| **Websites** | `/api/websites/*` | Authenticated CRUD, publish/unpublish, passcode updates, guest passcodes, tracks & section assignments |
| **Public** | `/api/public/*` | Public website fetch, passcode `/unlock` (`olw_wu_<id>`), protected media streaming, track list |
| **Media** | `/api/media/*` | Authenticated image/audio/handwritten-PDF/voice-note upload, signature checks, deletion |
| **Consent & Feedback** | `/api/consent/*`, `/api/feedback` | Versioned essential cookie consent persistence & public reports |
| **Admin** | `/api/admin/*` | Allowlist-guarded user management, login logs, audit logs, media & manual retention cleanup |

- **Migrations:** paired `.up.sql` / `.down.sql` files (`001` through `016`), tracked in `schema_migrations`.
- **Ownership & Isolation:** every website, track, media item, and preview-unlock cookie enforces strict server-side owner/website ID scoping.
- **Sessions:** stored in Redis with per-website O(1) unlock-token versioning on password changes or unpublishing.

---

## Security and privacy

**In place**

- Passwords & entry passcodes hashed with `bcrypt` and strict ownership checks on every website, track, and media route
- Random server-side sessions in `HttpOnly`, `Secure` (`SameSite`) cookies + CSRF validation on mutating requests
- Private media streamed behind unlock tokens (`olw_wu_<id>`) scoped to `/api/public` with O(1) Redis token revocation on password change or unpublish
- Upload magic-byte verification (JPEG/PNG/WebP/PDF/audio), failsafe 10-day retention (exempting handwritten letters & voice notes), and fail-closed schema checks
- Schema validation (Zod), parameterized SQL queries, rate limits, Cloudflare Turnstile checks, and strict CSP/Permissions headers (`camera=(self)`, `microphone=(self)`)
- On-device camera & canvas signatures never leave the user's device unless intentionally saved as part of a website draft

**Know before you share**

- Portable `?w=` links are **encoded, not encrypted**; use hosted `?public=<slug>` publishing with a unique passcode when you want server-enforced private access and protected media gating.
- Optional **Guest Passcode display** is view-only and shows visitors the guest code explicitly when enabled.

**Production architecture:** Cloudflare Workers (`wrangler.jsonc` + `node scripts/build-dist.mjs`) serves the static frontend and proxies `/api/*` to the Render Express 5 API (`render.yaml`), backed by TiDB Cloud (MySQL-compatible), Redis (sessions, OTPs, rate limits, scoped preview-unlock tokens), Backblaze B2 (private S3-compatible media storage), and Resend (email OTP & password reset). Includes full **English & Hindi (हिन्दी)** bilingual interface support.

**Reporting a vulnerability:** Please see [`SECURITY.md`](SECURITY.md) for private disclosure instructions.

---

## Engineering highlights

| Challenge | Approach |
|---|---|
| Sharing a personalised site without a content server | Store only differences from the defaults, encoded into the URL |
| Large media in a browser app | Text in localStorage, blobs in IndexedDB, images downscaled on upload |
| A 180-frame film on phones | Keyframes first, sliding fetch window, bounded bitmap cache, still-image fallback |
| Old drafts meeting a newer schema | Deep-merge every draft onto current defaults |
| Rich sound without audio assets | Effects synthesized with Web Audio |
| Word games in many scripts | Grapheme segmentation with `Intl.Segmenter` |
| A playful button that stays usable | The keyboard gets a direct, respectful "No" |

**Extending it**

- *New theme:* add to `themePresets` in `frontend/data/content.js`, matching tokens in `frontend/css/base.css`, and localized preset names in `frontend/data/i18n/{en,hi}.js`.
- *New template:* add to `STARTER_TEMPLATES` & `STARTER_TEMPLATES_HI`, plus its landing-page card.
- *New activity:* create a module with an init and cleanup function, then register its route in `frontend/js/navigation.js`, its panel in `frontend/index.html`, and its flag in `frontend/data/content.js`.

---

## Contributing

- **Bugs:** [open an issue](https://github.com/ADI2NOOB4U/ourlittleworld/issues) with steps, expected and actual behaviour, browser and device.
- **Ideas:** open an issue describing the moment it should create for the user.
- **Code:** please discuss first, since no license has been set. Then fork, branch, make a focused change, run `npm test`, check mobile and reduced motion, and open a pull request.

**Guidelines:** vanilla ES modules, minimal dependencies, clean up listeners and timers, use `textContent` for user content, never commit `.env` or personal media. See [Architecture Guide](docs/ARCHITECTURE.md).

---

## Technical Documentation

Detailed engineering documentation lives in focused guides so this README stays readable:

| Document | Contents |
| --- | --- |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | System diagram, frontend modules, 40 cinematic effects, security, storage & migration overview |
| [docs/LOCAL_DEVELOPMENT.md](docs/LOCAL_DEVELOPMENT.md) | Windows PowerShell & Linux/macOS setup plus verified environment variables (incl. `STORAGE_DRIVER`) |
| [DEVELOPMENT.md](DEVELOPMENT.md) | [Development guide](DEVELOPMENT.md) for local setup and testing |
| [docs/API.md](docs/API.md) | Complete REST API endpoint reference (`/api/auth`, `/api/websites`, `/api/media`, `/api/admin`, `/api/consent`) |
| [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md) | Common local, rehearsal, migration, Redis, microphone & DevTools fixes |
| [LEGAL_READINESS_AUDIT.md](LEGAL_READINESS_AUDIT.md) | Indian & international legal-readiness audit (DPDP, IT Rules 2026, CERT-In) — `Copyright (c) 2026 AMIGO` |

---

## License and acknowledgements

**All Rights Reserved — © 2026 AMIGO.** Public visibility on GitHub does not grant permission to reuse or redistribute this code or its assets without explicit permission.

Built with Express, Zod, ioredis, mysql2, bcryptjs and Helmet. Fonts served by Google Fonts.

---

<div align="center">

**Developer / Creator:** [Aditya Kumar Sharma (AMIGO / ADI2NOOB4U)](https://github.com/ADI2NOOB4U)

[Live Website](https://ourlittleworld.adityasam2007.workers.dev) · [Backend Health](https://ourlittleworld-api.onrender.com/api/health)

*Make something they will open twice.*

</div>
