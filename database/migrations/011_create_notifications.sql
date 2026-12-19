CREATE TABLE notifications (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  event_type ENUM('claim_received', 'claim_reviewed', 'match_suggested', 'match_response', 'report_updated') NOT NULL,
  title VARCHAR(160) NOT NULL,
  message VARCHAR(500) NOT NULL,
  related_item_id BIGINT UNSIGNED NULL,
  related_claim_id BIGINT UNSIGNED NULL,
  related_match_id BIGINT UNSIGNED NULL,
  read_at TIMESTAMP NULL DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_notifications_user_unread_created (user_id, read_at, created_at),
  CONSTRAINT fk_notifications_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_notifications_item FOREIGN KEY (related_item_id) REFERENCES items (id) ON DELETE SET NULL,
  CONSTRAINT fk_notifications_claim FOREIGN KEY (related_claim_id) REFERENCES claims (id) ON DELETE SET NULL,
  CONSTRAINT fk_notifications_match FOREIGN KEY (related_match_id) REFERENCES matches (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
