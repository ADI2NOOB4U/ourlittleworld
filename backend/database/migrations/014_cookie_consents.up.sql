CREATE TABLE IF NOT EXISTS cookie_consents (
  id CHAR(36) NOT NULL,
  consent_token_hash CHAR(64) NOT NULL,
  user_id CHAR(36) NULL,
  policy_version VARCHAR(32) NOT NULL,
  accepted_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_cookie_consent_token_version (consent_token_hash, policy_version),
  KEY idx_cookie_consent_user (user_id),
  CONSTRAINT fk_cookie_consent_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
