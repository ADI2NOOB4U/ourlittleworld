-- Enhance existing website_media metadata table
ALTER TABLE website_media
  ADD COLUMN checksum_sha256 CHAR(64) NULL AFTER size_bytes;

ALTER TABLE website_media
  ADD COLUMN width INT UNSIGNED NULL AFTER checksum_sha256;

ALTER TABLE website_media
  ADD COLUMN height INT UNSIGNED NULL AFTER width;

ALTER TABLE website_media
  ADD COLUMN processing_status ENUM('pending','ready','failed') NOT NULL DEFAULT 'ready' AFTER height;

ALTER TABLE website_media
  ADD COLUMN visibility ENUM('private','published') NOT NULL DEFAULT 'private' AFTER processing_status;

ALTER TABLE website_media
  ADD COLUMN is_variant TINYINT(1) NOT NULL DEFAULT 0 AFTER visibility;

ALTER TABLE website_media
  ADD COLUMN parent_media_id CHAR(36) NULL AFTER is_variant;

ALTER TABLE website_media
  ADD KEY idx_media_website_category (website_id, category);

ALTER TABLE website_media
  ADD KEY idx_media_owner_visibility (owner_id, visibility);

ALTER TABLE website_media
  ADD KEY idx_media_checksum (website_id, checksum_sha256);

-- Music Space tracks table (ready for future source types)
CREATE TABLE IF NOT EXISTS website_tracks (
  id CHAR(36) NOT NULL,
  website_id CHAR(36) NOT NULL,
  owner_id CHAR(36) NOT NULL,
  source_type ENUM('uploaded_mp3','youtube','spotify','youtube_music') NOT NULL DEFAULT 'uploaded_mp3',
  audio_media_id CHAR(36) NULL,
  cover_media_id CHAR(36) NULL,
  external_url VARCHAR(512) NULL,
  title VARCHAR(160) NOT NULL DEFAULT 'Untitled track',
  artist VARCHAR(160) NOT NULL DEFAULT '',
  description VARCHAR(600) NOT NULL DEFAULT '',
  duration_seconds DECIMAL(8,2) UNSIGNED NULL,
  track_order INT NOT NULL DEFAULT 0,
  is_published TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_tracks_website_order (website_id, track_order, created_at),
  KEY idx_tracks_owner (owner_id),
  KEY idx_tracks_published (website_id, is_published),
  CONSTRAINT fk_tracks_website FOREIGN KEY (website_id) REFERENCES websites(id) ON DELETE CASCADE,
  CONSTRAINT fk_tracks_owner FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_tracks_audio_media FOREIGN KEY (audio_media_id) REFERENCES website_media(id) ON DELETE SET NULL,
  CONSTRAINT fk_tracks_cover_media FOREIGN KEY (cover_media_id) REFERENCES website_media(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Photo Space gallery table
CREATE TABLE IF NOT EXISTS website_photos (
  id CHAR(36) NOT NULL,
  website_id CHAR(36) NOT NULL,
  owner_id CHAR(36) NOT NULL,
  original_media_id CHAR(36) NULL,
  variants_json JSON NULL,
  title VARCHAR(160) NOT NULL DEFAULT '',
  caption VARCHAR(600) NOT NULL DEFAULT '',
  description TEXT NULL,
  alt_text VARCHAR(255) NOT NULL DEFAULT '',
  collection_name VARCHAR(80) NOT NULL DEFAULT 'memories',
  display_order INT NOT NULL DEFAULT 0,
  is_published TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_photos_website_order (website_id, display_order, created_at),
  KEY idx_photos_owner (owner_id),
  KEY idx_photos_published (website_id, is_published),
  KEY idx_photos_collection (website_id, collection_name),
  CONSTRAINT fk_photos_website FOREIGN KEY (website_id) REFERENCES websites(id) ON DELETE CASCADE,
  CONSTRAINT fk_photos_owner FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_photos_original_media FOREIGN KEY (original_media_id) REFERENCES website_media(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
