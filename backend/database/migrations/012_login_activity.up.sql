SET @has_last_login_at = (
  SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'users' AND column_name = 'last_login_at'
);
SET @sql = IF(
  @has_last_login_at = 0,
  'ALTER TABLE users ADD COLUMN last_login_at DATETIME(3) NULL AFTER verified_at',
  'SELECT 1'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

CREATE TABLE IF NOT EXISTS login_activity (
  id CHAR(36) NOT NULL,
  user_id CHAR(36) NULL,
  email VARCHAR(255) NOT NULL,
  event_type ENUM('login_success','login_failed','google_login_success','logout','password_reset','session_revoked') NOT NULL,
  ip_address VARCHAR(64) NULL,
  user_agent VARCHAR(255) NULL,
  failure_reason VARCHAR(64) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_login_activity_user_created (user_id, created_at),
  KEY idx_login_activity_email_created (email, created_at),
  KEY idx_login_activity_created (created_at),
  CONSTRAINT fk_login_activity_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
