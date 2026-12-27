CREATE TABLE IF NOT EXISTS website_track_assignments (
  id CHAR(36) NOT NULL,
  website_id CHAR(36) NOT NULL,
  owner_id CHAR(36) NOT NULL,
  page_id VARCHAR(80) NOT NULL,
  track_id CHAR(36) NOT NULL,
  display_position INT NOT NULL DEFAULT 0,
  is_published TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_assignment_page_track (website_id, page_id, track_id),
  KEY idx_assignments_page_order (website_id, page_id, display_position, created_at),
  KEY idx_assignments_owner (owner_id),
  KEY idx_assignments_track (track_id),
  CONSTRAINT fk_assign_website FOREIGN KEY (website_id) REFERENCES websites(id) ON DELETE CASCADE,
  CONSTRAINT fk_assign_owner FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_assign_track FOREIGN KEY (track_id) REFERENCES website_tracks(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
