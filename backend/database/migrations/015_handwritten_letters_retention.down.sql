-- Rollback for migration 015 (leaves existing images, music, voice-notes, videos intact).
-- Note: Ensure no rows with category = 'documents' exist before narrowing the ENUM.

SET @has_purpose_idx = (
  SELECT COUNT(*) FROM information_schema.statistics
  WHERE table_schema = DATABASE() AND table_name = 'website_media' AND index_name = 'idx_media_purpose_retention'
);
SET @sql = IF(
  @has_purpose_idx > 0,
  'ALTER TABLE website_media DROP INDEX idx_media_purpose_retention',
  'SELECT 1'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @has_purpose_col = (
  SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'website_media' AND column_name = 'media_purpose'
);
SET @sql = IF(
  @has_purpose_col > 0,
  'ALTER TABLE website_media DROP COLUMN media_purpose',
  'SELECT 1'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

ALTER TABLE website_media
  MODIFY COLUMN category ENUM('images','music','voice-notes','videos') NOT NULL;
