-- Revert migration 017 safely.
-- Intentionally does NOT restore legacy 10-day expiration timestamps on existing keepsake photos.
ALTER TABLE website_media
  DROP COLUMN retention_policy;
