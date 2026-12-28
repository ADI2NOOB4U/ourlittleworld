DROP TABLE IF EXISTS admin_audit_log;

SET @has_retention_idx = (
  SELECT COUNT(*) FROM information_schema.statistics
  WHERE table_schema = DATABASE() AND table_name = 'website_media' AND index_name = 'idx_media_retention_expires'
);
SET @sql = IF(
  @has_retention_idx > 0,
  'ALTER TABLE website_media DROP INDEX idx_media_retention_expires',
  'SELECT 1'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @has_retention_col = (
  SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'website_media' AND column_name = 'retention_expires_at'
);
SET @sql = IF(
  @has_retention_col > 0,
  'ALTER TABLE website_media DROP COLUMN retention_expires_at',
  'SELECT 1'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
