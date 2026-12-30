ALTER TABLE websites
  ADD COLUMN deletion_state ENUM('active', 'pending') NOT NULL DEFAULT 'active' AFTER status;

ALTER TABLE websites
  ADD INDEX idx_websites_owner_deletion (owner_id, deletion_state);

CREATE TABLE IF NOT EXISTS website_deletion_jobs (
  website_id CHAR(36) NOT NULL,
  owner_id CHAR(36) NOT NULL,
  title VARCHAR(120) NOT NULL,
  storage_keys JSON NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (website_id),
  KEY idx_website_deletion_owner (owner_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
