ALTER TABLE items
  ADD COLUMN keywords VARCHAR(500) NOT NULL DEFAULT '' AFTER description,
  ADD COLUMN latitude DECIMAL(9, 6) NULL AFTER event_date,
  ADD COLUMN longitude DECIMAL(9, 6) NULL AFTER latitude;
