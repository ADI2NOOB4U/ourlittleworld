-- Migration 015: Handwritten Letter keepsake retention exemption and PDF document category
-- Prepared locally ONLY. Do NOT execute on production without explicit approval.

SET @has_purpose_col = (
  SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'website_media' AND column_name = 'media_purpose'
);
SET @sql = IF(
  @has_purpose_col = 0,
  "ALTER TABLE website_media ADD COLUMN media_purpose VARCHAR(32) NOT NULL DEFAULT 'general' AFTER category",
  'SELECT 1'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @has_purpose_idx = (
  SELECT COUNT(*) FROM information_schema.statistics
  WHERE table_schema = DATABASE() AND table_name = 'website_media' AND index_name = 'idx_media_purpose_retention'
);
SET @sql = IF(
  @has_purpose_idx = 0,
  'ALTER TABLE website_media ADD KEY idx_media_purpose_retention (category, media_purpose, retention_expires_at)',
  'SELECT 1'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Extend category ENUM to allow PDF handwritten letters while preserving all existing categories.
ALTER TABLE website_media
  MODIFY COLUMN category ENUM('images','music','voice-notes','videos','documents') NOT NULL;
