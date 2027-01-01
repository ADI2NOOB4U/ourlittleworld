-- Issue #1: Keepsake photos default to permanent retention (NULL retention_expires_at).
-- Clears legacy auto-assigned 10-day expiration from existing keepsake media.
ALTER TABLE website_media
  ADD COLUMN retention_policy VARCHAR(32) NOT NULL DEFAULT 'permanent';

UPDATE website_media
  SET retention_expires_at = NULL,
      retention_policy = 'permanent'
  WHERE category IN ('images', 'music', 'voice-notes', 'documents')
    AND (media_purpose IS NULL OR media_purpose <> 'temporary');
