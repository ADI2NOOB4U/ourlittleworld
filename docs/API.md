# Our Little World — API Reference

All routes are mounted under `/api` in `backend/src/server.js`. Mutating authenticated routes require a valid `X-CSRF-Token` header matching the `olw_csrf` cookie.

## Health
- `GET /api/health` — minimal uptime check (`{ status: "ok" }`).
- `GET /api/health/ready` — verifies MySQL, Redis, active `storageDriver`, and `rehearsalDatabase`.

## Auth (`/api/auth`)
- `GET /api/auth/csrf` — issue CSRF token.
- `GET /api/auth/google/config` — public Google OAuth client ID.
- `GET /api/auth/turnstile/config` — public Turnstile config (`enabled`, `siteKey`, `localMock`).
- `POST /api/auth/register` — signup with Turnstile + Zod strong password validation.
- `POST /api/auth/login` — login with Turnstile + rate limiting.
- `POST /api/auth/verify-email` — verify 6-digit email OTP.
- `POST /api/auth/resend-verification` — resend OTP (Turnstile protected).
- `POST /api/auth/verification-email` — update unverified email (`requireAuth`, Turnstile).
- `POST /api/auth/forgot-password` / `POST /api/auth/reset-password` — reset password (revokes all active sessions).
- `POST /api/auth/google` / `POST /api/auth/google/link` — Google OAuth sign-in & account linking.
- `POST /api/auth/logout` — destroy current session (`requireAuth`).
- `GET /api/auth/me` — current authenticated user (`requireAuth`).
- `DELETE /api/auth/me` — permanently delete account, websites, sessions, and media (`requireAuth`).

*(Dev-only OTP/reset inspection routes exist exclusively when `NODE_ENV === 'development'` and `LOCAL_TEST_MODE === 'isolated'`.)*

## Websites (`/api/websites`, all require `requireAuth`)
- `GET /api/websites` / `POST /api/websites` (`4mb` JSON limit)
- `GET /api/websites/:id` / `PUT /api/websites/:id` (`4mb` JSON limit) / `DELETE /api/websites/:id`
- `POST /api/websites/:id/duplicate`
- `POST /api/websites/:id/publish` / `POST /api/websites/:id/unpublish`
- `PUT /api/websites/:id/preview-password` / `PUT /api/websites/:id/guest-access`
- `POST /api/websites/:id/invite`
- `POST /api/websites/:id/media` (`40mb` JSON limit; accepts optional `mediaPurpose`: `'general'`, `'handwritten_letter'`, `'voice_note'`)
- Tracks, page-track assignments, and photos CRUD under `/:id/tracks`, `/:id/pages/:pageId/tracks`, `/:id/photos`.

## Public Websites (`/api/public/websites`)
- `GET /api/public/websites/:slug`
- `POST /api/public/websites/:slug/unlock` — sets website-scoped unlock cookie (`olw_wu_<websiteId>`).
- `GET /api/public/websites/:slug/tracks` / `/:slug/pages/:pageId/tracks` / `/:slug/photos`

## Media (`/api/media` & `/api/public/media`)
- `GET /api/media/:mediaId` — private owner-only stream with HTTP Range support (`requireAuth`).
- `DELETE /api/media/:mediaId` — owner-only delete with published-protection guard (`requireAuth`).
- `GET /api/public/media/:mediaId` — published stream; enforces scoped unlock cookie when website is password-protected (`Cache-Control: private, no-store`).

## Consent & Feedback
- `GET /api/consent/cookies` / `POST /api/consent/cookies` / `DELETE /api/consent/cookies`
- `POST /api/feedback` — feedback submission (Turnstile + validation).

## Admin (`/api/admin`, all require `requireAuth` + `requireAdmin`)
- `GET /api/admin/users` — paginated user list (includes `migrationPending` metadata on pre-012 DBs).
- `GET /api/admin/users/:userId/sessions` / `POST /api/admin/users/:userId/sessions/revoke`
- `GET /api/admin/login-activity`
- `GET /api/admin/media` / `GET /api/admin/media/:mediaId/file` / `DELETE /api/admin/media/:mediaId`
- `POST /api/admin/media/cleanup-expired`
- `GET /api/admin/audit`
