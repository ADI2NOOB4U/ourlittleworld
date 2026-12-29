# Our Little World — Architecture

This document summarizes the verified architecture of **Our Little World** as implemented in the repository.

## High-Level System

```mermaid
flowchart LR
    U["Creator / Recipient Browser"] --> CF["Cloudflare Workers<br/>(frontend dist/ + /api/* proxy)"]
    CF --> API["Render Web Service<br/>(Express 5 + Node.js)"]
    API --> DB["TiDB Cloud (MySQL)<br/>users, websites, media metadata, logs"]
    API --> R["Render Key Value (Redis)<br/>sessions, OTP, rate limits, unlock cookies"]
    API --> B2["Backblaze B2 (S3-compatible)<br/>private media storage"]
    API --> RS["Resend<br/>OTP & password reset emails"]
    U --> TS["Cloudflare Turnstile & Google Sign-In"]
```

## Frontend Modules (`frontend/`)

- **Core shell:** `index.html`, `admin.html`, `404.html`, and 5 policy pages (`privacy.html`, `terms.html`, `cookies.html`, `community-guidelines.html`, `content-rules.html`).
- **Styling & themes:** Semantic CSS variables in `css/base.css` powering three preserved palettes — `deep-wine`, `warm-cream`, and `midnight-navy` — plus `platform.css`, `layout.css`, `dashboard.css`, `i18n.css`, and feature stylesheets (`photo-mode.css`, `handwritten-letter.css`, `voice-notes.css`, `bonus-corner.css`).
- **Interactive experiences:**
  - `cinematic-effects.js` & `animations.css` — 40 cinematic effects across 4 categories with `low`, `balanced`, and `cinematic` profiles, plus 3D depth toggle and login-modal pause.
  - `glass-intro.js` — optional multi-tap *Lovely Memories* glass-break opening intro (with low-end mobile degradation).
  - `letter-experience.js` & `handwritten-letter.js` — 6-scene wax-seal envelope opening plus multi-page uploaded handwritten letter reader (zoom, rotate, crop, PDF support).
  - `photo-mode.js` — 12 Photo Mode templates, demo-only interactive preview modal, Two-Picture Overlay Reveal, Custom Photo Creator, and per-website saved custom templates.
  - `voice-notes.js` — native `MediaRecorder` recorder, unchecked-by-default permission confirmation, non-autoplaying player, immediate hardware track cleanup.
  - `bonus-corner.js` & `bonus-corner-data.js` — *Still Together, Miles Apart* (4 tabs: Play Together, Read Together, Movie Night, Couple Challenges).
  - `relationships.js` — 15 relationship types with adaptive wording across romantic, friendship, parents, family, and custom profiles.
  - `i18n.js` & `data/i18n/{en,hi}.js` — zero-dependency English/Hindi localization (202 keys, `en-IN`/`hi-IN` formatting, separate creator vs. published-site scopes).

## Security & Media Storage Lifecycle

- **Auth & sessions:** Email/password signup requires 6-digit OTP email verification (or Google Sign-In). Duplicate-email signups return neutral responses. Sessions are opaque Redis keys in `HttpOnly`, `SameSite` cookies; password resets revoke all active sessions for the user.
- **Request limits:** Global `express.json({ limit: '100kb' })` protects public routes; larger limits (`4mb` website saves, `40mb` media uploads) are scoped behind `requireAuth`.
- **Media storage (`STORAGE_DRIVER`):**
  - `s3` (Backblaze B2 private bucket in production): random server-generated object keys, magic-byte validation (`images`, `music`, `voice-notes`, `videos`, `documents`), 100 MB per-user storage quota.
  - `local` (development/rehearsal): filesystem adapter under `backend/storage/`.
- **Private & locked access:** Locked published websites gate media behind scoped Redis unlock cookies (`olw_wu_<websiteId>`) with `Cache-Control: private, no-store`.
- **Retention:** Ordinary uploaded images (`category = 'images'`) are scheduled for 10-day automatic deletion. Handwritten letters (`media_purpose = 'handwritten_letter'`, `category = 'documents'`) and voice notes (`category = 'voice-notes'`, `media_purpose = 'voice_note'`) are **exempt** and kept until deleted by the creator.
- **Headers:** `frontend/_headers` sets `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy: camera=(self), microphone=(self), geolocation=()`.

## Database Migrations (`backend/database/migrations/`)

- `001`–`011`: Users, feedback, websites, media (`ENUM('images','music','voice-notes','videos')`), auth upgrade, preview password, music/photo infrastructure.
- `012_login_activity`: Adds `users.last_login_at` and `login_activity` table *(prepared, pending prod execution)*.
- `013_admin_audit_and_retention`: Adds `website_media.retention_expires_at`, backfill for `category = 'images'`, and `admin_audit_log` *(prepared, pending prod execution)*.
- `014_cookie_consents`: Creates `cookie_consents` table storing hashed consent tokens *(prepared, pending prod execution)*.
- `015_handwritten_letters_retention`: Adds `media_purpose` and extends `category` ENUM with `'documents'` for PDF handwritten letters *(prepared, pending prod execution)*.
