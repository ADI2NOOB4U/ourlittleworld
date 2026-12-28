# Our Little World Backend

## Development infrastructure

See [DOCKER.md](DOCKER.md) for Docker Compose setup and lifecycle commands.

See `../docs/setup/BACKEND_SETUP.md` for native setup, migrations, environment variables, and test commands.

## Authentication upgrade

Configure Google Identity Services:

1. Open Google Cloud Console and create or select a project.
2. Configure the OAuth consent screen and add the production support email.
3. Create a Web application OAuth client under Credentials.
4. Add the frontend origins under Authorized JavaScript origins, for example `http://127.0.0.1:8765` locally and `https://your-domain.example` in production.
5. Set `GOOGLE_CLIENT_ID` in `backend/.env`. The client secret is not needed for Google Identity Services ID-token verification.

Configure Resend:

1. Add and verify a sender domain in Resend.
2. Create an API key with send permission.
3. Set `RESEND_API_KEY` and `EMAIL_FROM` in `backend/.env`.
4. Set `APP_URL` and `FRONTEND_URL` to the deployed backend and frontend origins.
5. Do not set `EMAIL_DEV_MODE=true` in production.

Local development can expose the latest OTP and password reset token only when `NODE_ENV=development`, `LOCAL_TEST_MODE=isolated`, and `EMAIL_DEV_MODE=true` are all explicit: `GET /api/auth/dev/verification/:email` and `GET /api/auth/dev/password-reset/:email`. These routes are never registered or enabled in production.

Existing accounts are preserved and marked as grandfathered by migration 007/008, including their IDs, websites, published links, and media. Migration 007/008 verifies legacy status for rollout compatibility but does not claim proof of current email ownership. New password registrations become ownership-proved only after OTP verification. Existing or legacy accounts may sign in by password and explicitly link a matching, Google-verified email identity; a Google login never silently links an existing email match.

## Public feedback

Feedback submitted through `POST /api/feedback` is stored in the private `feedback` MySQL table. There is no public feedback retrieval endpoint.

Retrieve feedback as the project owner using Docker and the configured root credentials:

```powershell
cd C:\Users\maste\Desktop\code
docker compose exec mysql sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" our_little_world -e "SELECT id,name,email,category,message,contact_permission,status,created_at FROM feedback ORDER BY created_at DESC;"'
```

Email notifications are not configured. Feedback is stored reliably in MySQL only; no email-send success is claimed.

## Support configuration

Public UPI configuration is stored in `../data/support-config.js`:

- `UPI_ID` must contain a verified UPI ID before the UPI link is rendered.
- `UPI_QR_IMAGE` may contain a public image path such as `assets/images/support/upi-qr.png`.
- Suggested QR asset location: `assets/images/support/upi-qr.png`.
- Until `UPI_ID` is replaced, the support page shows "Payment details coming soon" and does not generate a UPI link or fake QR.
