DROP TABLE IF EXISTS password_reset_codes;
DROP TABLE IF EXISTS email_verification_codes;
ALTER TABLE users DROP INDEX uq_users_google_subject;
ALTER TABLE users DROP COLUMN verified_at;
ALTER TABLE users DROP COLUMN auth_provider;
ALTER TABLE users DROP COLUMN google_subject;
