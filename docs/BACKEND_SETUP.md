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
```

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

```powershell
cd C:\Users\maste\Desktop\code\backend
npm.cmd test
```

Unit tests run without external services. Integration tests run only when `/api/health` reports both MySQL and Redis available.

## Frontend

The existing frontend uses `meta[name="api-base"]` in `index.html`. Development defaults to `http://127.0.0.1:3001`. For same-origin deployment, set that meta value to an empty string or remove it.
