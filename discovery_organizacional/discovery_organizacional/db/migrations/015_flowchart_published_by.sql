-- Phase 3 gap closure 03-09: autor da publicação por versão
ALTER TABLE process_flowcharts
  ADD COLUMN IF NOT EXISTS published_by uuid REFERENCES users(id);

CREATE INDEX IF NOT EXISTS idx_process_flowcharts_published_by
  ON process_flowcharts(published_by)
  WHERE published_by IS NOT NULL;
