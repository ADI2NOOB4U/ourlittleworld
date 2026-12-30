DROP TABLE IF EXISTS website_deletion_jobs;

ALTER TABLE websites
  DROP INDEX idx_websites_owner_deletion;

ALTER TABLE websites
  DROP COLUMN deletion_state;
