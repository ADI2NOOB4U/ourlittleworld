ALTER TABLE websites
  ADD COLUMN preview_password_hash VARCHAR(255) NULL AFTER published_config;

ALTER TABLE websites
  ADD COLUMN preview_password_enabled TINYINT(1) NOT NULL DEFAULT 0 AFTER preview_password_hash;

ALTER TABLE websites
  ADD COLUMN preview_password_hint VARCHAR(255) NULL AFTER preview_password_enabled;
