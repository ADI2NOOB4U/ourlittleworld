SET @has_legacy_account = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='users' AND column_name='legacy_account');
SET @sql = IF(@has_legacy_account=0, 'ALTER TABLE users ADD COLUMN legacy_account TINYINT(1) NOT NULL DEFAULT 0 AFTER email_verified', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

UPDATE users
SET legacy_account=1,
    email_verified=1,
    verified_at=COALESCE(verified_at, created_at),
    auth_provider=COALESCE(auth_provider, 'password');
