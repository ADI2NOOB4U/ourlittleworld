CREATE TABLE IF NOT EXISTS feedback (
  id CHAR(36) NOT NULL,
  name VARCHAR(80) NULL,
  email VARCHAR(255) NULL,
  category ENUM('General Feedback','Feature Suggestion','Bug Report','Design & Experience','Other') NOT NULL,
  message TEXT NOT NULL,
  contact_permission TINYINT(1) NOT NULL DEFAULT 0,
  status ENUM('new','reviewed','closed') NOT NULL DEFAULT 'new',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_feedback_status_created (status, created_at),
  KEY idx_feedback_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
