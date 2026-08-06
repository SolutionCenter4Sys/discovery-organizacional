-- Phase 3: autosave generation counter (EDIT-01, D-04)
ALTER TABLE process_flowcharts
  ADD COLUMN IF NOT EXISTS edit_generation integer NOT NULL DEFAULT 0;
