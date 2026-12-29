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
> The project is not yet deployed. Replace the placeholders below when it is.

| | |
|---|---|
| **Live demo** | `[ LIVE DEMO — ADD DEPLOYMENT URL ]` |
| **Production website** | `[ PRODUCTION WEBSITE URL ]` |
| **Demo video** | `[ PROJECT DEMO VIDEO URL ]` |
| **Screenshots** | `[ SCREENSHOTS DIRECTORY ]` (suggested: `docs/screenshots/`) |

### Preview

| View | Screenshot | Motion |
|---|---|---|
| Homepage | *coming soon* | *GIF: scroll film* |
| Creator dashboard | *coming soon* | |
| Website editor | *coming soon* | *GIF: live preview while typing* |
| Recipient experience | *coming soon* | *GIF: breaking the wax seal* |
| Mobile | *coming soon* | *GIF: heart to rose* |

<!-- After adding the files, delete the table above and remove these comment markers.
<p align="center">
  <img src="docs/screenshots/homepage.png" alt="Homepage" width="49%">
  <img src="docs/screenshots/dashboard.png" alt="Creator dashboard" width="49%">
  <img src="docs/screenshots/editor.png" alt="Website editor" width="49%">
  <img src="docs/screenshots/recipient-entry.png" alt="Recipient entry screen" width="49%">
  <img src="docs/screenshots/mobile.png" alt="Mobile view" width="30%">
</p>
-->

---

## Overview

A love letter in a chat thread gets buried. **Our Little World** gives it a place: a small website made for one person, built without writing code.

**For** anyone preparing an anniversary, birthday, proposal or just-because gift.

**How it works today**

1. Create an account.
2. Start from a template and edit it in the Creator Studio.
3. Copy a share link. The website's content travels inside the link itself.

> [!IMPORTANT]
> **Current scope.** The backend handles **accounts and sessions only**. Website drafts and uploaded media live in the creator's browser. Text, settings and external media URLs travel in a share link; **uploaded photos and audio do not**. Server-side publishing is on the [roadmap](#roadmap).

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
| Email invitations, QR codes, WhatsApp or native share sheet, gift cards | Not implemented |
| Guest accounts or server-enforced recipient permissions | Not implemented |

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
    U([Creator or recipient]) --> FE
    subgraph Browser
        FE[Static frontend<br/>ES modules]
        LS[(localStorage<br/>drafts)]
        IDB[(IndexedDB<br/>media)]
        FE <--> LS
        FE <--> IDB
    end
    FE -->|auth only| API
    subgraph Server
        API[Express API] --> MW[CORS, Helmet, CSRF, validation]
        MW --> SVC[Auth, session and<br/>rate-limit services]
        SVC --> DB[(MySQL<br/>users)]
        SVC --> R[(Redis<br/>sessions, limits)]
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

Email verification is **not** implemented; the database column exists but nothing sets it.

### Creating and publishing

```mermaid
flowchart TD
    A[Creator] --> B[Pick template]
    B --> C[Creator Studio]
    C -->|350 ms debounce| D[(localStorage)]
    C --> E[Live preview]
    C --> F[Publish]
    F --> G[Mark draft published]
    G --> H[Remove local media IDs]
    H --> I[Keep only differences from defaults]
    I --> J[Base64url into ?w= link]
    J --> K[Recipient]
```

### Recipient access

```mermaid
flowchart TD
    A[Open shared link] --> B[Decode content in browser]
    B --> C[Merge with defaults]
    C --> D{Entry screen and secret word on?}
    D -- No --> G[Website]
    D -- Yes --> E[Tap to begin]
    E --> F{Word matches, checked in browser?}
    F -- No --> E
    F -- Yes --> G
```

No account is needed to view. The secret word is a **playful gate, not security**.

### Media handling

```mermaid
flowchart TD
    A[Choose file] --> B{Type and size valid?}
    B -- No --> X[Show error]
    B -- Yes --> C{Image?}
    C -- Yes --> D[Canvas resize to 1600 px max<br/>if the result is smaller]
    C -- No --> E[Keep audio as is]
    D --> F[(IndexedDB)]
    E --> F
    F --> G[Object URL]
    G --> H[Gallery, timeline, cards or player]
```

Limits: images 10 MB (JPG, PNG, WEBP), audio 25 MB. A server-side storage adapter exists in `backend/src/services/` but **no API route uses it yet**.

### Sharing

```mermaid
flowchart LR
    A[Website config] --> B[Portable link] --> C[Copy and send by any app]
    A --> D[Local preview link] --> E[This browser only]
    A --> F[JSON export] --> G[Import elsewhere]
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
│   │   ├── routes/ · controllers/  # Auth endpoints
│   │   ├── models/                 # User queries
│   │   └── services/               # Auth, sessions, rate limit, media adapter
│   ├── database/                   # Migration runner, SQL, seed notice
│   ├── storage/                    # Reserved private media root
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
| Frontend | HTML, CSS, JavaScript ES modules | No framework, no build step |
| Browser APIs | localStorage, IndexedDB, Canvas, SVG, Web Audio, Web Animations, View Transitions, MediaDevices | Storage, rendering, sound, camera |
| Fonts | Cormorant Garamond, DM Sans, Caveat (Google Fonts) | Typography |
| Backend | Node.js, Express 5 | REST API |
| Database | MySQL 8.4 via `mysql2` 3 | User accounts |
| Sessions and limits | Redis 7 via `ioredis` 5 | Server-side sessions, login throttling |
| Security | `bcryptjs` 3, `helmet` 8, `cors` 2, `cookie-parser` 1 | Hashing, headers, origins, cookies |
| Validation | Zod 4 | Request schemas |
| Config | `dotenv` 17 | Environment variables |
| Testing | `node:test` | Unit and integration |
| Local services | Docker Compose | MySQL and Redis |

Email and cloud storage: none yet.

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

The frontend is static. The `api-base` meta tag in `index.html` points to the local API by default; set it for your environment (empty for same-origin). Also set `NODE_ENV=production`, `ALLOWED_FRONTEND_ORIGINS` and strong secrets, and serve over HTTPS. Update the canonical URLs, Open Graph tags, `robots.txt` and `sitemap.xml` to your real domain.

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

```mermaid
erDiagram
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
    schema_migrations {
        varchar id PK
        datetime applied_at
    }
```

- **Migrations:** paired `.up.sql` / `.down.sql` files, tracked in `schema_migrations`. `npm run db:rollback` reverts the latest one (the only current rollback **drops the users table**).
- **Ownership:** there are no server-side website or media records, so no server-side ownership checks exist for them yet.
- **Sessions:** stored in Redis, not MySQL.

---

## Security and privacy

**In place**

- Passwords hashed with bcrypt (cost 12) and a strength policy
- Random server-side sessions in an `HttpOnly` cookie; `Secure` and strict same-site in production
- CSRF protection on state-changing requests
- Login throttling
- Schema validation, parameterised queries, request size limit
- Origin allow-list and security headers on the API
- Camera opens only on request and images stay on the device

**Know before you share**

- A share link is **encoded, not encrypted**. Anyone with it can read its contents.
- The secret word is not protection. Do not reuse a real password.
- Drafts and media are stored in the browser; avoid shared computers.

**Not yet covered:** registration rate limiting, email verification, password reset, account deletion, server-side media protection, a security audit.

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
- [x] Creator dashboard and studio with local autosave
- [x] Portable share links
- [x] Letter, timeline, gallery, games, surprises, themes and templates

**Groundwork present, not wired up**
- [ ] Server media storage (adapter and validation tested, no routes)
- [ ] Email verification (database column only)

**Planned**
- [ ] Server-side website storage and public URLs
- [ ] Cross-device sync and cloud media
- [ ] Spotify playback integration

**Future possibilities**
- [ ] Server-enforced private access
- [ ] Email invitations, QR codes, native sharing
- [ ] More templates, custom domains, creator analytics
- [ ] Native-speaker review of the Flower Garden translations

---

## Contributing

- **Bugs:** [open an issue](https://github.com/ADI2NOOB4U/ourlittleworld/issues) with steps, expected and actual behaviour, browser and device.
- **Ideas:** open an issue describing the moment it should create for the user.
- **Code:** please discuss first, since no license has been set. Then fork, branch, make a focused change, run `npm test`, check mobile and reduced motion, and open a pull request.

**Guidelines:** vanilla ES modules, minimal dependencies, clean up listeners and timers, use `textContent` for user content, never commit `.env` or personal media. See [performance guidelines](docs/PERFORMANCE.md).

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

**No open-source license has been specified.** All rights are reserved by default; public visibility does not grant permission to reuse or redistribute this code or its assets.

Built with Express, Zod, ioredis, mysql2, bcryptjs and Helmet. Fonts served by Google Fonts.

---

<div align="center">

**Developer / Creator:** `[ADD YOUR NAME AND PROFILE LINK]`

`[ LIVE DEMO — ADD DEPLOYMENT URL ]` · `[ PROJECT DEMO VIDEO URL ]`

*Make something they will open twice.*

</div>
