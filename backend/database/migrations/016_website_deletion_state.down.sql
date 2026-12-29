ALTER TABLE websites
  DROP INDEX idx_websites_owner_deletion,
  DROP COLUMN deletion_state;
