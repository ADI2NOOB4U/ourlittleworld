ALTER TABLE websites
  ADD COLUMN deletion_state ENUM('active', 'pending') NOT NULL DEFAULT 'active' AFTER status,
  ADD INDEX idx_websites_owner_deletion (owner_id, deletion_state);
