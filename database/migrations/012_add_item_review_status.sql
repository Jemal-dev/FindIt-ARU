ALTER TABLE items
  ADD COLUMN review_status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'approved' AFTER status,
  ADD KEY idx_items_review_type_status_created (review_status, report_type, status, created_at);
