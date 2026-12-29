# Our Little World — Legal, Privacy & Consent Readiness Audit

**Last updated:** December 29, 2026  
**Scope:** Local codebase review (including Voice Notes, Handwritten Love Letters, Photo Mode, Bonus Corner, Cookie Consent, and Admin Console).  
**Important:** This document is an engineering and policy readiness audit prepared for **qualified Indian legal counsel**. It is **not** legal advice and does **not** certify compliance with any law.

---

## 1. Status Legend
- **Implemented and tested** — Code and automated tests exist and pass locally.
- **Implemented, not yet browser-tested** — Code and automated/contract tests pass; live browser QA pending.
- **Requires owner input** — Real business/contact/grievance details must be supplied by AMIGO.
- **Requires legal counsel** — Applicability or wording requires qualified legal review.
- **Requires infrastructure change** — Hosting, logging, retention, or migration action required.
- **Not applicable, with explanation** — Outside current scope based on verified architecture.
- **Not yet implemented** — Planned safeguard not yet built.

---

## 2. Indian Legal Framework Assessment

| Statute / Instrument | Status & Official Commencement | Applicability to Our Little World | Technical / Operational Status |
| --- | --- | --- | --- |
| **Digital Personal Data Protection Act, 2023 & DPDP Rules, 2025** (`G.S.R. 843(E)` & `G.S.R. 846(E)`, notified Nov 13, 2025) | Phased: Phase I (Nov 13, 2025 — DPBI/procedural); Phase II (Nov 13, 2026 — Consent Managers); **Phase III (May 13, 2027 — core Data Fiduciary obligations, itemized notices, valid consent, 72h breach notice, retention limits, Data Principal rights)** | **Upcoming (prepare now)** — applies when processing digital personal data in India or offering services to individuals in India | **Implemented, not yet browser-tested** (account deletion, consent separation, retention notices); **Requires owner input** (Grievance Officer name/role and contact monitoring); **Requires legal counsel** (itemized notice and safeguards for the selected children's-data policy) |
| **Information Technology Act, 2000** | In force | **Applicable** — intermediary safe harbour (s. 79), unauthorized access/privacy offences | **Requires legal counsel** (intermediary classification review) |
| **IT (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021** incl. **Feb 2026 Amendments** (notified Feb 10, 2026; effective **Feb 20, 2026**) | In force | **Potentially applicable** — introduces Rule 2(1)(wa) Synthetically Generated Information (SGI) and compressed takedowns (**3 hours** court/government orders; **2 hours** NCII / severe impersonation) | **Owner input partly supplied** (email configured; officer name/role and contact monitoring remain unverified); **Requires operational setup** (2h/3h incident escalation SLA) |
| **IT (SPDI) Rules, 2011** | In force during transition to DPDP May 2027 | **Conditional** — applies to body corporates handling Sensitive Personal Data or Information | **Requires legal counsel** |
| **CERT-In Directions (28 Apr 2022)** | In force | **Conditional / Likely applicable** — 6-hour cybersecurity incident reporting, 180-day log retention in India, PoC designation | **Requires infrastructure change & legal counsel** (verify log retention location/duration across Render/TiDB/Cloudflare) |
| **Copyright Act, 1957** (incl. sound recordings & performer rights) | In force | **Applicable** — uploaded songs, recordings, photos, and PDFs | **Implemented and tested** (terms, rights confirmation checkbox, reporting route); **Owner-provided takedown email configured** (monitoring not verified) |
| **POCSO Act, 2012** | In force | **Applicable** — zero tolerance for any sexual content involving minors | **Requires operational escalation** (reporting & immediate takedown workflow) |
| **Bharatiya Nyaya Sanhita, 2023 (BNS)** | In force | **Applicable** — harassment, extortion, defamation, impersonation, voyeurism/privacy offences | **Implemented** (prohibitions in Community Guidelines & Content Rules) |
| **Consumer Protection Act, 2019 & E-Commerce Rules** | In force | **Conditional** — triggered only if paid plans/transactions are offered | **Not applicable, with explanation** (no live paid checkout currently in codebase) |

### Authoritative Sources
- MeitY — DPDP Rules, 2025 & Commencement Notifications (`G.S.R. 843(E)`, `G.S.R. 846(E)`): https://www.meity.gov.in/
- MeitY — IT (Intermediary Guidelines and Digital Media Ethics Code) Amendment Rules, 2026: https://www.meity.gov.in/
- CERT-In Directions (28 April 2022): https://www.cert-in.org.in/

---

## 3. Verified Data Processors & Infrastructure
- **Cloudflare Workers** — Frontend static delivery and `/api/*` reverse proxy.
- **Cloudflare Turnstile** — Bot/abuse challenge on auth forms.
- **Render** — Node.js Express backend (`ourlittleworld-api.onrender.com`).
- **TiDB Cloud (MySQL)** — Accounts, websites, media metadata, login activity, admin audit logs, cookie consent records.
- **Render Key Value (Redis)** — Opaque sessions, OTP hashes, rate limits, scoped unlock cookies.
- **Backblaze B2 (S3-compatible, private bucket `us-east-005`)** — Private object storage for uploaded images, handwritten letters, music, and voice notes.
- **Resend** — Transactional email (OTP verification, password reset).
- **Google OAuth & Google Fonts** — Optional sign-in and typography.

*(Cross-border storage and processing locations across Render, TiDB Cloud, Backblaze B2, and Cloudflare must be reviewed by Indian legal counsel against CERT-In 180-day Indian log requirements and future DPDP cross-border notifications.)*

---

## 4. Consent Flows & Separation of Purposes
- **Cookie Consent** (`frontend/js/cookie-consent.js`): Essential cookies only (`olw_session`, `olw_csrf`, `olw_wu_<id>`, `olw_consent`). Does **not** bundle microphone access or marketing.
- **Voice Notes Recording Consent** (`frontend/js/voice-notes.js`): Unchecked-by-default affirmative confirmation required **before** saving/uploading a voice note. Microphone permission is requested **only** when the user clicks *Start Recording*.
- **No AI Voice Manipulation:** Zero voice cloning, voiceprints, speaker ID, AI voice generation, or external automatic transcription.

---

## 5. Media Retention & Deletion Lifecycle
| Media Type | Storage Category / Purpose | Auto-Expiry | Deletion Triggers |
| --- | --- | --- | --- |
| Ordinary uploaded images | `images` / `general` | **10 days after upload**; `mediaRetentionService.js` filters `category = 'images'` and excludes handwritten letters / voice notes by `media_purpose` | Manual delete, website delete, account delete, retention job; cleanup does not exclude published websites |
| Handwritten letter pages | `images` / `handwritten_letter` | **Exempt** (kept until creator deletes) | Creator deletes page/letter, deletes website, or deletes account |
| PDF handwritten letters | `documents` / `handwritten_letter` *(requires migration 015)* | **Exempt** | Creator deletes page/letter, deletes website, or deletes account |
| Voice Notes | `voice-notes` / `voice_note` | **Exempt** (kept until creator deletes) | Creator deletes note, replaces note (old deleted), deletes website, or deletes account |
| Music tracks | `music` / `general` | **Exempt** | Creator deletes track, website, or account |

*Encryption honesty:* Media is encrypted in transit (HTTPS) and stored in private buckets with auth/CSRF/unlock-cookie gating, but is **not** end-to-end encrypted.

---

## 6. Age & Children's Data Decision (Owner Choice Recorded; Implementation + Legal Review Open)
- Options presented to the owner: restrict creators to adults; allow ages 13–17 with guardian protections while excluding younger children; allow all ages only with verified parent/guardian involvement; or defer the product decision.
- **Owner-selected product policy (Dec 29, 2026):** allow all ages only with verified parent/guardian involvement. This records a product choice, **not** a legal conclusion or compliance determination.
- Code check: there is no general creator age gate, date-of-birth collection, or parent/guardian verification. The optional Just Us Level 3 feature has a self-declared 18+ confirmation; that is a feature gate, not a platform-wide age policy or verified age check.
- **Open work:** implement the selected age/guardian flow and have qualified counsel assess the policy and safeguards before launch. Do not treat a checkbox or this audit as proof of verifiable parental involvement.

---

## 7. International Applicability (High-Level)
- **EU GDPR / UK GDPR:** Conditionally applicable only if targeting or systematically serving residents in the EEA/UK.
- **California CCPA/CPRA & US state privacy / recording-consent laws:** Conditionally applicable based on US user base, revenue thresholds, and state two-party recording-consent statutes (handled partially by uploader permission notice, not legally verified consent).
- **COPPA (US):** Applicable if directed to or knowingly collecting data from children under 13.

---

## 8. Launch Blockers (Owner Input / Infrastructure / Legal)
1. **Contact readiness** — owner-provided `adityasam2007@gmail.com` is configured for privacy, support, grievance, and takedown contacts (`frontend/data/support-config.js`). The Grievance Officer name/role is still blank, and monitoring of this inbox must be confirmed before launch.
2. **Legal entity name, governing-law clause, and registered jurisdiction** (`terms.html`).
3. **Production DB migrations** — Review, back up TiDB, and approve pending migrations `012`, `013`, `014`, and `015`.
4. **Render env var** — Set `ADMIN_EMAILS`.
5. **CERT-In & cross-border review** — Confirm log retention duration (180 days) and jurisdictional compliance with Indian counsel.
6. **Live browser QA** — Re-run Chrome DevTools QA (with remote debugging enabled) across Voice Notes, Photo Mode, Handwritten Letters, Bonus Corner, and mobile viewports.
7. **2h / 3h Takedown SOP** — Establish monitored response procedure for IT Rules 2026 timelines.

---

## 9. Detailed Statutory Timeline & SGI Addendum (Corrected Dec 29, 2026)

### A. IT Rules, 2021 — February 2026 Amendments (Effective 20 February 2026)
- **Actual-knowledge / court / government order removal:** **3 hours** (reduced from 36 hours).
- **Specified intimate / morphed / severe synthetic impersonation complaints:** **2 hours** (reduced from 24 hours).
- **Expedited grievance timeline:** **36 hours** where applicable under Rule 3(2) categories; general grievance disposal **7 days** (confirm exact sub-clause applicability with Indian legal counsel).
- **Periodic user-information reminders:** Rule 3(1)(c) periodic reminder to users of Terms, Privacy Policy, and Community Guidelines remains an operational requirement if classified as an intermediary.
- **Note on Gazette & Corrigenda:** Verify against the official Gazette of India notifications and any subsequent corrigenda; government FAQs are explanatory only and do not replace the notified Rules.

### B. CERT-In vs. Media Retention Distinction
- **Media retention** (Backblaze B2 objects: 10-day ordinary images; creator-controlled handwritten letters & voice notes) is **separate** from **ICT system-log retention**.
- **CERT-In Directions (28 April 2022)** require:
  - **6-hour** reporting of specified cybersecurity incidents.
  - **180-day** rolling retention of ICT system logs **within Indian jurisdiction**.
  - Designated Point of Contact (PoC).
- Current hosting providers (Render, TiDB Cloud, Backblaze B2 `us-east-005`, Cloudflare) do **not** automatically guarantee 180-day Indian-jurisdiction log retention — **Requires infrastructure change & Indian legal counsel review.**

### C. DPDP Rule 8 Retention & Phased Commencement
- Core **Data Fiduciary duties** (including **DPDP Rule 8** erasure/retention rules, itemized notices, valid consent, and 72-hour breach reporting) commence on **May 13, 2027** (Phase III of `G.S.R. 843(E)` / `G.S.R. 846(E)`).
- Product safeguards are built proactively now; legal review is required before May 13, 2027.

### D. Photo Mode & Voice Notes — SGI Assessment
- **Voice Notes:** Normal human microphone recording is **not** voice synthesis or SGI. Users are prohibited from uploading voice clones or impersonations.
- **Photo Mode (incl. Two-Picture Overlay):** Pure CSS/image composition of two creator-supplied photographs (no AI face-swapping, no identity manipulation, no generative alteration). However, if a user uploads AI-synthesized media created externally, intermediary SGI disclosure/takedown obligations could still be triggered where applicable.

### E. Verified Audio Format Compatibility Matrix
| Format | Browser MIME | Upload Ext | Magic Bytes Checked | Backend Support |
| --- | --- | --- | --- | --- |
| WebM / Opus | `audio/webm` (`;codecs=opus`) | `.webm` | EBML `1A 45 DF A3` | Supported & tested |
| MP4 / AAC | `audio/mp4` | `.m4a` or `.mp4` | `ftyp` (`M4A`/`M4B`/`mp42`/`isom`) | Supported & tested |
| OGG / Opus | `audio/ogg` (`;codecs=opus`) | `.ogg` | `OggS` | Supported & tested |
| WAV | `audio/wav` | `.wav` | `RIFF....WAVE` | Supported & tested |
| MP3 | `audio/mpeg` | `.mp3` | `ID3` or MPEG sync | Supported & tested |

*(Real device microphone playback verification across iOS Safari, Android Chrome, and desktop Firefox/Edge remains pending live browser QA.)*
