<div align="center">

<img src="assets/social/share-og-1200x630.png" alt="Our Little World: make a little world for someone you love" width="100%">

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
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [License and acknowledgements](#license-and-acknowledgements)

---

## Live application

> [!NOTE]
> The static frontend is deployed at the Workers URL below. Backend connectivity and production account flows still depend on environment configuration and have not been verified from this repository.

| | |
|---|---|
| **Live demo** | [ourlittleworld.adityasam2007.workers.dev](https://ourlittleworld.adityasam2007.workers.dev) |
| **Production website** | `[ PRODUCTION WEBSITE URL ]` |
| **Demo video** | `[ PROJECT DEMO VIDEO URL ]` |
| **Screenshots** | [`assets/screenshots/`](assets/screenshots/) |

### Visual showcase

<table>
<tr>
<td width="50%" valign="top">
<h3>Homepage</h3>
<img src="assets/screenshots/homepage.png" alt="Our Little World landing page with its romantic hero and feature previews" width="100%">
<p>A first look at the keepsake-site experience.</p>
</td>
<td width="50%" valign="top">
<h3>Creator dashboard</h3>
<img src="assets/screenshots/creator-dashboard.png" alt="Creator dashboard showing website projects and creation controls" width="100%">
<p>Manage, preview and open personal website projects.</p>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<h3>Website editor</h3>
<img src="assets/screenshots/website-editor.png" alt="Website editor with customization controls and a live website preview" width="100%">
<p>Shape the story and see the site take form in the studio.</p>
</td>
<td width="50%" valign="top">
<h3>Recipient preview</h3>
<img src="assets/screenshots/recipient-experience.png" alt="Recipient view of a personalized Our Little World website" width="100%">
<p>The finished, recipient-facing keepsake.</p>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<h3>Recipient entry</h3>
<img src="assets/screenshots/recipient-entry.png" alt="Recipient entry screen before opening a personalized website" width="100%">
<p>The welcome gate before entering a private site.</p>
</td>
<td width="50%" valign="top">
<h3>Mobile homepage</h3>
<img src="assets/screenshots/mobile-homepage.png" alt="Mobile layout of the Our Little World homepage" width="100%">
<p>A narrow-screen view of the landing experience.</p>
</td>
</tr>
</table>

---

## Overview

A love letter in a chat thread gets buried. **Our Little World** gives it a place: a small website made for one person, built without writing code.

**For** anyone preparing an anniversary, birthday, proposal or just-because gift.

**How it works today**

1. Create an account.
2. Start from a template and edit it in the Creator Studio.
3. Publish a recipient site or share a portable link. Portable links encode their content in the URL; published sites use server-backed access controls.

> [!IMPORTANT]
> **Current scope.** The backend supports creator accounts, server-backed website drafts, publishing, guest passcodes and media routes. Guest passcodes are deliberately visible to anyone on the published entry page and grant recipient access only; the creator's private passcode is separate. Portable `?w=` links are encoded, not encrypted, and should not be used to protect secrets.

---

## Features

<table>
<tr>
<td width="50%" valign="top">

### Creator Studio
- Dashboard: open, preview, copy link, rename, duplicate, delete
- Twelve editor panels with live preview
- Debounced autosave with a save-status indicator
- Storage-full errors reported in the editor
- JSON export and import
- Per-section and whole-site reset

</td>
<td width="50%" valign="top">

### Storytelling
- Love letter with wax-seal opening
- Story timeline with photos
- Memory gallery: grid, editorial or masonry, with swipeable lightbox
- Relationship day counter and date countdowns
- Relationship Museum (five rooms)
- Soundtrack assignable per section

</td>
</tr>
<tr>
<td valign="top">

### Play and surprises
- Memory Match, Love Quiz, Catch My Heart, Unscramble
- Flower Garden with 50 languages
- Proposal with printable certificate
- Heart burst and animated rose
- Virtual hug, scratch card, compliments
- Pose-matching camera (stays on device)
- Video surprise (your own MP4 URL)

</td>
<td valign="top">

### Look and sharing
- Templates: Love Letter, Our Story, Scrapbook, Proposal
- Themes: Deep Wine, Warm Cream, Midnight Navy
- Three type pairings, three atmospheres, custom accents
- Self-contained share link with optional custom base URL
- Optional secret-word entry screen
- Offline banner and slow-load screen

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
| Email invitations, QR codes, WhatsApp or native share sheet, gift cards | ✅ (email delivery requires provider configuration; development mode has a fallback) |
| Guest passcode for a published website | ✅ Creator-controlled, publicly displayed, view-only recipient access; separate from the private passcode |

---

## The animation engine — small interactions, big feelings

No animation library. Every effect uses CSS keyframes, the Web Animations API, SVG, Canvas 2D, `requestAnimationFrame` or the Web Audio API.

| Animation | What happens (trigger) | Technology | Source |
|---|---|---|---|
| **Scroll film** | Landing-page scroll scrubs 180 frames | Canvas, `ImageBitmap`, rAF | [`scroll-film.js`](js/scroll-film.js) |
| **Wax-seal letter** | Seal pours, stamps; drag or tap to break it | State machine, CSS | [`letter-experience.js`](js/letter-experience.js) |
| **Heart burst and rose** | Three taps burst hearts and grow a rose | DOM particles, SVG, CSS | [`extras.js`](js/extras.js) |
| **Flower Garden** | 50 petals bloom, each carrying a phrase | Generated SVG, canvas particles | [`flower-garden.js`](js/flower-garden.js) |
| **Runaway "No"** | Button springs away; occasionally gets punched | rAF spring, inline SVG, CSS | [`proposal.js`](js/proposal.js) |
| **Envelope and certificate** | "Yes" opens an envelope onto a certificate | Web Animations API | [`proposal.js`](js/proposal.js) |
| **Thumbprint stamp** | Press and hold the certificate | Pointer events, CSS | [`proposal.js`](js/proposal.js) |
| **Scratch card** | Drag to reveal a message | Canvas compositing | [`extras.js`](js/extras.js) |
| **Hug meter** | Hold a button to fill the bar | CSS width transition | [`extras.js`](js/extras.js) |
| **Falling hearts** | Catch hearts, dodge stones | Canvas game loop | [`catch-hearts.js`](js/catch-hearts.js) |
| **Card flip and match** | Tap pairs of cards | CSS | [`memory-game.js`](js/memory-game.js) |
| **Entry heartbeat, tab reveals** | Unlocking and changing tabs | Web Animations API | [`motion.js`](js/motion.js) |
| **Tab transitions** | Changing tabs | View Transitions API, with fallback | [`navigation.js`](js/navigation.js) |
| **Hero cycle, scroll reveals** | Landing page | Timers, `IntersectionObserver` | [`landing.js`](js/landing.js) |
| **Synthesized sound** | Chimes, wax cracks, stamps, paper | Web Audio oscillators and noise | [`sfx.js`](js/sfx.js) |
| **Music crossfade** | Moving between sections | `<audio>` volume ramp | [`music.js`](js/music.js) |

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

- **Reduced motion:** a global CSS override, plus explicit JavaScript branches for the letter, proposal, hearts, particles, scroll film, landing page and transitions.
- **Cleanup:** games, proposal, garden, camera and scroll film cancel their timers, frames, listeners or streams.
- **Bounded work:** capped particle counts, device-pixel-ratio limits on canvases, and a 14 (mobile) or 24 (desktop) frame decoded cache.
- **Keyboard:** letter seal, petals, card games, quiz, word puzzle and catch game are operable from the keyboard.
- **Audio:** effects are generated in code, so no sound files ship. Music uses `preload="none"`.

**Known gaps:** the hug meter and scratch card are pointer-only. The scroll-film frames total about 51 MB (loaded progressively).

---

## Architecture

### System overview

```mermaid
%%{init: {'theme':'base','themeVariables':{'primaryColor':'#f5ebe6','primaryTextColor':'#3d0f1c','primaryBorderColor':'#8e3b4f','lineColor':'#b55d6e'}}}%%
flowchart LR
    U([Creator or recipient]) -->|HTTPS| CF
    CF -->|HTML, modules and assets| FE
    FE -->|same-origin /api/*| CF
    CF -->|HTTPS API_ORIGIN| API
    subgraph Browser
        FE[Static frontend<br/>ES modules]
        LS[(localStorage<br/>local drafts)]
        IDB[(IndexedDB<br/>local media)]
        FE <--> LS
        FE <--> IDB
    end
    subgraph Edge
        CF[Cloudflare Worker<br/>static assets and API proxy]
    end
    subgraph Server
        API[Express API] --> MW[CORS, Helmet, CSRF, validation]
        MW --> SVC[Auth, website, media<br/>and recipient routes]
        SVC --> DB[(MySQL<br/>users, websites, media)]
        SVC --> R[(Redis<br/>sessions, limits)]
        SVC --> MS[Private local media storage]
    end
```

### Authentication

```mermaid
sequenceDiagram
    participant B as Browser
    participant A as API
    participant M as MySQL
    participant R as Redis
    B->>A: GET /api/auth/csrf
    A-->>B: CSRF token and cookie
    alt Register
        B->>A: POST /api/auth/register
        A->>M: Check email, store bcrypt hash
    else Log in
        B->>A: POST /api/auth/login
        A->>R: Count attempt
        A->>M: Find user and verify password
    end
    A->>R: Create session
    A-->>B: HttpOnly session cookie
    B->>A: GET /api/auth/me
    A->>R: Read and extend session
    A-->>B: User profile
```

Creator accounts, website records and media metadata are stored server-side. Local drafts and portable websites can also use browser storage.

### Creating and publishing

```mermaid
flowchart TD
    A[Creator] --> B[Pick template]
    B --> C[Creator Studio]
    C -->|Local autosave| D[(Browser storage)]
    C -->|Save draft and upload media| E[Authenticated API]
    E --> F[(MySQL website draft)]
    E --> G[(Private media storage)]
    C --> H[Publish request]
    H --> E
    E --> I[Copy draft to published config]
    I --> J[Recipient URL: ?public=slug]
    J --> K[Recipient]
    C --> L[Portable share]
    L --> M[Encode config into ?w= URL]
    M --> N[Recipient browser decodes content]
```

### Recipient access

```mermaid
flowchart TD
    A[Open published URL] --> B[GET published config]
    B --> C{Private passcode enabled?}
    C -- No --> H[Published website]
    C -- Yes --> D[Entry gate and enabled public guest code]
    D --> E[Visitor types a passcode]
    E --> F{Private hash or active guest code matches?}
    F -- No --> D
    F -- Yes --> G[Return published config]
    G --> H
    I[Open portable ?w= link] --> J[Decode content in browser]
    J --> K[Merge with defaults]
```

Published recipients do not need an account. Private passcodes are verified server-side; guest passcodes are intentionally public and provide view-only access to the published site. Portable `?w=` links contain encoded content and do not provide secure access control.

### Media handling

```mermaid
flowchart TD
    A[Choose file] --> B[Validate type, size and file content]
    B --> C{Valid?}
    C -- No --> X[Show error]
    C -- Yes --> D[Upload to authenticated media route]
    D --> E[(Private server storage)]
    D --> F[(MySQL media metadata)]
    E --> G[Publish only when referenced by published content]
    G --> H[Published media route]
    H --> I[Gallery, timeline, cards or player]
```

Creator uploads use authenticated website media routes and are stored by the backend's local media adapter. Public media lookup is limited to media associated with a published website; drafts remain behind creator authentication.

### Sharing

```mermaid
flowchart LR
    A[Website config] --> B[Portable ?w= link] --> C[Encoded content in URL]
    A --> D[Publish] --> E[Server-backed ?public=slug URL]
    E --> F[Guest or private passcode gate]
    E --> G[Email, QR, WhatsApp or native share]
    A --> H[JSON export] --> I[Import elsewhere]
```

---

## Project structure

```text
ourlittleworld/
├── index.html                      # App shell: landing, auth, dashboard, studio, website
├── *-website-*.html, digital-love-letters.html, couple-website-inspiration.html
│                                   # Five static SEO guide pages
├── css/
│   ├── base.css                    # Design tokens, themes, base styles
│   ├── layout.css                  # Components and section layouts
│   ├── animations.css              # Keyframes and reduced-motion rules
│   └── platform.css                # Landing page and guides
├── js/
│   ├── app.js                      # Entry point: routing modes, rendering, lightbox
│   ├── auth.js                     # Account UI, API client, dashboard
│   ├── editor.js                   # Creator Studio
│   ├── storage.js                  # localStorage, IndexedDB, share-link codec
│   ├── navigation.js               # Hash routing and view transitions
│   ├── landing.js                  # Landing page interactions
│   ├── loader.js                   # Load screen and offline banner
│   ├── dates.js                    # Counters and countdowns
│   ├── music.js · sfx.js           # Soundtrack and synthesized effects
│   ├── motion.js · scroll-film.js  # Transitions and the scroll film
│   ├── letter-experience.js        # Wax-seal letter
│   ├── proposal.js                 # Proposal and certificate
│   ├── flower-garden.js            # SVG flowers
│   ├── extras.js                   # Heart rose, scratch, hug, compliments
│   ├── pose-camera.js              # On-device camera
│   └── memory-game.js · love-quiz.js · catch-hearts.js · unscramble-game.js
├── worker.mjs                      # Cloudflare static assets and same-origin API proxy
├── data/
│   ├── content.js                  # Defaults, templates, themes, languages, schema merge
│   └── tracks.js                   # Default track map
├── assets/
│   ├── icons/ · social/            # Favicon, touch icon, share images
│   ├── images/scroll-film/         # 180 JPEG frames
│   └── audio/ · fonts/ · video/    # Placeholders
├── backend/
│   ├── src/
│   │   ├── server.js               # Express app and health check
│   │   ├── config/                 # Environment, MySQL, Redis
│   │   ├── middleware/             # Auth, CSRF, validation, errors
│   │   ├── routes/ · controllers/  # Auth, websites, media and recipient APIs
│   │   ├── models/                 # Users, websites, media, photos and tracks
│   │   └── services/               # Auth, sessions, verification, email and media storage
│   ├── database/                   # Migration runner, SQL, seed notice
│   ├── storage/                    # Private local media root
│   ├── tests/                      # Unit and integration tests
│   └── .env.example
├── docs/                           # Backend setup, performance, PRD stub
├── docker-compose.yml              # MySQL 8.4 and Redis 7
└── robots.txt · sitemap.xml
```

---

## Technology stack

| Layer | Technology | Role |
|---|---|---|
| Frontend | HTML, CSS, JavaScript ES modules | No framework or frontend build step |
| Edge | Cloudflare Worker Static Assets | Static frontend and same-origin `/api/*` proxy |
| Browser APIs | localStorage, IndexedDB, Canvas, SVG, Web Audio, Web Animations, View Transitions, MediaDevices | Storage, rendering, sound, camera |
| Fonts | Cormorant Garamond, DM Sans, Caveat (Google Fonts) | Typography |
| Backend | Node.js, Express 5 | REST API |
| Database | MySQL 8.4 via `mysql2` 3 | Accounts, website configs and media metadata |
| Sessions and limits | Redis 7 via `ioredis` 5 | Server-side sessions and rate limits |
| Security | `bcryptjs` 3, `helmet` 8, `cors` 2, `cookie-parser` 1 | Hashing, headers, origins, cookies |
| Validation | Zod 4 | Request schemas |
| Config | `dotenv` 17 | Environment variables |
| Testing | `node:test` | Unit and integration |
| Local services | Docker Compose | MySQL and Redis |

Transactional email requires provider credentials. The active media API uses private local storage; the R2 adapter is present but is not wired into the current media controller.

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

Wait until both report healthy. Without Docker, see [Backend Setup](docs/BACKEND_SETUP.md). The passwords in `docker-compose.yml` are development placeholders: change them, and match them in `backend/.env`.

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

### 6. Serve the frontend

In a second terminal, from the repository root:

```bash
python3 -m http.server 8765 --bind 127.0.0.1    # macOS / Linux
```

```powershell
py -m http.server 8765 --bind 127.0.0.1         # Windows
```

Open <http://127.0.0.1:8765>. Use `127.0.0.1` rather than `localhost`, so cookies reach the API.

### Tests

```bash
cd backend
npm test
```

The integration test skips unless the API, MySQL and Redis are reachable.

### Deploying

The Cloudflare Worker serves the static frontend and proxies same-origin `/api/*` requests to the backend. Set the Worker variable `API_ORIGIN` to the backend's HTTPS origin before deploying; until it is set, API requests fail closed with HTTP 503. Do not put a localhost or backend URL in the frontend's `api-base` meta tag.

Set `API_ORIGIN` as a Cloudflare Worker secret (for example, with `npx wrangler secret put API_ORIGIN`; Wrangler prompts for the value) to keep the origin available across deployments without committing it. Use the actual Render HTTPS origin, with no path or credentials.

In Render, configure `ALLOWED_FRONTEND_ORIGINS` to the exact HTTPS frontend origin (currently `https://ourlittleworld.adityasam2007.workers.dev`) and set `FRONTEND_ORIGIN`, `FRONTEND_URL` and `APP_URL` to the appropriate public URLs. The same-origin proxy keeps browser session and CSRF cookies on the frontend origin; Render must still allow the browser's frontend `Origin` for API mutations. `render.yaml` marks these values for dashboard configuration.

Before production use, verify the Render database and Redis connections, run migrations through the approved release process, configure OAuth and Turnstile for the deployed domain, and confirm the selected persistent media storage is actually wired into the media controller. The current controller writes to local disk; Render local files should not be assumed persistent. Update canonical URLs, Open Graph tags, `robots.txt` and `sitemap.xml` only after the permanent domain is confirmed.

<details>
<summary><b>Troubleshooting</b></summary>

| Symptom | Likely cause and fix |
|---|---|
| First sign-up or login returns 500 | Open `/api/health`, then retry |
| "Cannot reach the account server" | Backend not running, or wrong `api-base` |
| Origin errors | Add the frontend origin to `ALLOWED_FRONTEND_ORIGINS` |
| Signed out right after login | Mixed `localhost` and `127.0.0.1` |
| "Invalid or missing CSRF token" after a long session | Reload the page |
| Health shows `degraded` | Check `docker compose ps` and `.env` values |
| Port already in use | Change the Compose mapping and `.env` together |
| Photos missing on another device | Expected: uploads stay local. Use HTTPS media URLs |

</details>

---

## API and database

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `GET` | `/api/health` | None | MySQL and Redis status |
| `GET` | `/api/auth/csrf` | None | Issue CSRF token |
| `POST` | `/api/auth/register` | CSRF | Create account and session |
| `POST` | `/api/auth/login` | CSRF | Log in (rate limited) |
| `POST` | `/api/auth/logout` | Session and CSRF | End session |
| `GET` | `/api/auth/me` | Session | Current user |
| `PUT` | `/api/websites/:id/guest-access` | Owner session and CSRF | Enable, disable or regenerate a guest passcode |
| `PUT` | `/api/websites/:id/preview-password` | Owner session and CSRF | Set or disable the private passcode; only a hash is stored |
| `GET` | `/api/public/websites/:slug` | None | Return published recipient data and the guest passcode when enabled |
| `POST` | `/api/public/websites/:slug/unlock` | Passcode | Accept the guest or private passcode; return published content |

```mermaid
erDiagram
    users ||--o{ websites : owns
    websites ||--o{ website_media : contains
    users {
        char id PK
        varchar username
        varchar email UK
        varchar password_hash
        tinyint email_verified
        varchar account_status
        datetime created_at
        datetime updated_at
    }
    websites {
        char id PK
        char owner_id FK
        varchar title
        varchar slug UK
        enum status
        json draft_config
        json published_config
        varchar preview_password_hash
        tinyint preview_password_enabled
    }
    website_media {
        char id PK
        char website_id FK
        char owner_id FK
        varchar category
        varchar mime_type
        varchar storage_key
    }
    schema_migrations {
        varchar id PK
        datetime applied_at
    }
```

- **Migrations:** paired `.up.sql` / `.down.sql` files, tracked in `schema_migrations`. `npm run db:rollback` reverts the latest migration; review its `.down.sql` before running it.
- **Ownership:** website and media records belong to creator accounts. Creator changes require an authenticated session; recipient routes expose published content only.
- **Guest access:** an enabled guest passcode is intentionally public on the recipient entry page. It unlocks published content as `accessType: "guest"` and grants no creator session or edit permissions. It is separate from the bcrypt-hashed private passcode.
- **Sessions:** stored in Redis, not MySQL.

---

## Security and privacy

**In place**

- Account passwords hashed with bcrypt (cost 12) and a strength policy; published-site private passcodes are stored as bcrypt hashes
- Random server-side sessions in an `HttpOnly` cookie; `Secure` and strict same-site in production
- CSRF protection on state-changing requests
- Login and recipient-unlock throttling
- Schema validation, parameterised queries, request size limit
- Origin allow-list and security headers on the API
- Camera opens only on request and images stay on the device

**Know before you share**

- A portable `?w=` share link is **encoded, not encrypted**. Anyone with it can read its contents.
- Published-site private passcodes are checked server-side; guest passcodes are public by design, view-only, and can be disabled or regenerated by the creator.
- Creator uploads are stored by the backend's private local media adapter. Portable links do not include uploaded media.

**Not yet covered:** registration rate limiting, account deletion, a security audit.

**Reporting a vulnerability:** there is no security policy yet. Please do not post exploit details publicly; open an issue asking the maintainer for a private channel.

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

- *New theme:* add to `themePresets` in `data/content.js` and matching tokens in `css/base.css`.
- *New template:* add to `STARTER_TEMPLATES`, plus its landing-page card.
- *New activity:* create a module with an init and cleanup function, then register its route in `navigation.js`, its panel in `index.html` and its flag in `content.js`.

---

## Roadmap

**Implemented**
- [x] Accounts, sessions, login throttling
- [x] Email verification and password reset
- [x] Creator dashboard and studio with server-backed drafts
- [x] Website publishing, private passcodes and view-only guest passcodes
- [x] Authenticated media uploads and published-media routes
- [x] Portable share links
- [x] Letter, timeline, gallery, games, surprises, themes and templates

**Groundwork present, not wired up**
- [ ] Cloudflare R2 media storage (the active media controller currently uses local storage)

**Planned**
- [ ] Cross-device sync and cloud media
- [ ] Spotify playback integration

**Future possibilities**
- [ ] More templates, custom domains, creator analytics
- [ ] Native-speaker review of the Flower Garden translations

---

## Contributing

- **Bugs:** [open an issue](https://github.com/ADI2NOOB4U/ourlittleworld/issues) with steps, expected and actual behaviour, browser and device.
- **Ideas:** open an issue describing the moment it should create for the user.
- **Code:** please discuss first, since no license has been set. Then fork, branch, make a focused change, run `npm test`, check mobile and reduced motion, and open a pull request.

**Guidelines:** vanilla ES modules, minimal dependencies, clean up listeners and timers, use `textContent` for user content, never commit `.env` or personal media. See [performance guidelines](docs/PERFORMANCE.md).

---

## License and acknowledgements

**No open-source license has been specified.** All rights are reserved by default; public visibility does not grant permission to reuse or redistribute this code or its assets.

Built with Express, Zod, ioredis, mysql2, bcryptjs and Helmet. Fonts served by Google Fonts.

---

<div align="center">

**Developer / Creator:** `AMIGO` · [GitHub](https://github.com/ADI2NOOB4U)

`[Website](https://ourlittleworld.adityasam2007.workers.dev)` · `[ PROJECT DEMO VIDEO URL ]`

**Contact:** `[Email](adityasam2007@gmail.com)`

*Make something they will open twice.*

</div>
