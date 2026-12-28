DROP TABLE IF EXISTS login_activity;

SET @has_last_login_at = (
  SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'users' AND column_name = 'last_login_at'
);
SET @sql = IF(
  @has_last_login_at > 0,
  'ALTER TABLE users DROP COLUMN last_login_at',
  'SELECT 1'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
