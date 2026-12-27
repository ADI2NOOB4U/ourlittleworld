CREATE TABLE IF NOT EXISTS websites (
  id CHAR(36) NOT NULL,
  owner_id CHAR(36) NOT NULL,
  title VARCHAR(120) NOT NULL DEFAULT 'Untitled website',
  slug VARCHAR(160) NULL,
  status ENUM('draft','published','archived') NOT NULL DEFAULT 'draft',
  draft_config JSON NULL,
  published_config JSON NULL,
  published_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_websites_slug (slug),
  KEY idx_websites_owner_status (owner_id, status),
  KEY idx_websites_updated_at (updated_at),
  CONSTRAINT fk_websites_owner FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
