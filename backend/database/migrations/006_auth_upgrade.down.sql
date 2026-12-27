DROP TABLE IF EXISTS password_reset_codes;
DROP TABLE IF EXISTS email_verification_codes;
ALTER TABLE users
  DROP INDEX IF EXISTS uq_users_google_subject,
  DROP COLUMN IF EXISTS verified_at,
  DROP COLUMN IF EXISTS auth_provider,
  DROP COLUMN IF EXISTS google_subject;
