SET @has_legacy_account = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='users' AND column_name='legacy_account');
SET @sql = IF(@has_legacy_account=0, 'ALTER TABLE users ADD COLUMN legacy_account TINYINT(1) NOT NULL DEFAULT 0 AFTER email_verified', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Safe normalization only: never blindly mark unverified accounts as verified or legacy.
UPDATE users
SET auth_provider=COALESCE(auth_provider, 'password')
WHERE auth_provider IS NULL;
