ALTER TABLE locations
  ADD COLUMN is_active TINYINT(1) NOT NULL DEFAULT 1 AFTER name,
  ADD KEY idx_locations_active_name (is_active, name);
