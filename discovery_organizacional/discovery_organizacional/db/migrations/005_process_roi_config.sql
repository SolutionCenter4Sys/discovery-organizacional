-- Per-process ROI configuration parameters.
-- When set, these override the global defaults (localStorage roi_config) for that process.
ALTER TABLE processes
  ADD COLUMN IF NOT EXISTS roi_hourly_rate_area    NUMERIC(10,2),
  ADD COLUMN IF NOT EXISTS roi_hourly_rate_dev     NUMERIC(10,2),
  ADD COLUMN IF NOT EXISTS roi_hours_to_build      NUMERIC(10,2),
  ADD COLUMN IF NOT EXISTS roi_working_hours_month NUMERIC(10,2);
