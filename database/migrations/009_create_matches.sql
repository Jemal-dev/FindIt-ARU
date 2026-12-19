CREATE TABLE matches (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  lost_item_id BIGINT UNSIGNED NOT NULL,
  found_item_id BIGINT UNSIGNED NOT NULL,
  score TINYINT UNSIGNED NOT NULL,
  status ENUM('suggested', 'accepted', 'rejected') NOT NULL DEFAULT 'suggested',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_matches_item_pair (lost_item_id, found_item_id),
  KEY idx_matches_lost_status_score (lost_item_id, status, score),
  KEY idx_matches_found_status_score (found_item_id, status, score),
  CONSTRAINT fk_matches_lost_item FOREIGN KEY (lost_item_id) REFERENCES items (id) ON DELETE CASCADE,
  CONSTRAINT fk_matches_found_item FOREIGN KEY (found_item_id) REFERENCES items (id) ON DELETE CASCADE,
  CONSTRAINT chk_matches_distinct_items CHECK (lost_item_id <> found_item_id),
  CONSTRAINT chk_matches_score_range CHECK (score <= 100)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
