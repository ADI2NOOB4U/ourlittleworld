ALTER TABLE website_media DROP INDEX idx_media_checksum;
ALTER TABLE website_media DROP INDEX idx_media_owner_visibility;
ALTER TABLE website_media DROP INDEX idx_media_website_category;
ALTER TABLE website_media DROP COLUMN parent_media_id;
ALTER TABLE website_media DROP COLUMN is_variant;
ALTER TABLE website_media DROP COLUMN visibility;
ALTER TABLE website_media DROP COLUMN processing_status;
ALTER TABLE website_media DROP COLUMN height;
ALTER TABLE website_media DROP COLUMN width;
ALTER TABLE website_media DROP COLUMN checksum_sha256;

DROP TABLE IF EXISTS website_photos;
DROP TABLE IF EXISTS website_tracks;
