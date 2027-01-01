-- Issue #10: Privacy-conscious creator insights, recipient reactions, and private replies.
CREATE TABLE IF NOT EXISTS website_insights_events (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  website_id VARCHAR(64) NOT NULL,
  event_type VARCHAR(48) NOT NULL,
  page_id VARCHAR(64) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX idx_wie_website_created (website_id, created_at),
  INDEX idx_wie_website_type (website_id, event_type)
);

CREATE TABLE IF NOT EXISTS website_reactions (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  website_id VARCHAR(64) NOT NULL,
  reaction_key VARCHAR(32) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX idx_wr_website_key (website_id, reaction_key)
);

CREATE TABLE IF NOT EXISTS website_replies (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  website_id VARCHAR(64) NOT NULL,
  sender_name VARCHAR(80) NOT NULL DEFAULT '',
  message TEXT NOT NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX idx_wrep_website_created (website_id, created_at)
);
