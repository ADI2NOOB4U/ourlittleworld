SET @has_retention_col = (
  SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'website_media' AND column_name = 'retention_expires_at'
);
SET @sql = IF(
  @has_retention_col = 0,
  'ALTER TABLE website_media ADD COLUMN retention_expires_at DATETIME(3) NULL AFTER created_at',
  'SELECT 1'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @has_retention_idx = (
  SELECT COUNT(*) FROM information_schema.statistics
  WHERE table_schema = DATABASE() AND table_name = 'website_media' AND index_name = 'idx_media_retention_expires'
);
SET @sql = IF(
  @has_retention_idx = 0,
  'ALTER TABLE website_media ADD KEY idx_media_retention_expires (category, retention_expires_at)',
  'SELECT 1'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Backfill 10-day deletion deadline for existing uploaded images
UPDATE website_media
SET retention_expires_at = DATE_ADD(created_at, INTERVAL 10 DAY)
WHERE category = 'images' AND retention_expires_at IS NULL;

CREATE TABLE IF NOT EXISTS admin_audit_log (
  id CHAR(36) NOT NULL,
  admin_user_id CHAR(36) NULL,
  admin_email VARCHAR(255) NOT NULL,
  action VARCHAR(64) NOT NULL,
  target_type VARCHAR(40) NOT NULL,
  target_id VARCHAR(64) NULL,
  details_json JSON NULL,
  ip_address VARCHAR(64) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_admin_audit_created (created_at),
  KEY idx_admin_audit_target (target_type, target_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
