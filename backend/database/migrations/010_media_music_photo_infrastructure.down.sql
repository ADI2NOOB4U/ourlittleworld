DROP TABLE IF EXISTS website_photos;
DROP TABLE IF EXISTS website_tracks;

ALTER TABLE website_media
  DROP INDEX idx_media_checksum,
  DROP INDEX idx_media_owner_visibility,
  DROP INDEX idx_media_website_category,
  DROP COLUMN parent_media_id,
  DROP COLUMN is_variant,
  DROP COLUMN visibility,
  DROP COLUMN processing_status,
  DROP COLUMN height,
  DROP COLUMN width,
  DROP COLUMN checksum_sha256;
