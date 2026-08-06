-- ============================================================
-- 014_flowchart_drafts_and_version_note.sql
-- Phase 3 gap closure — rascunhos compartilhados + changelog de versão
-- ============================================================

ALTER TABLE process_flowcharts
  ADD COLUMN IF NOT EXISTS version_change_note text;

CREATE TABLE IF NOT EXISTS flowchart_drafts (
  process_id    uuid         PRIMARY KEY REFERENCES processes(id) ON DELETE CASCADE,
  reactflow_json jsonb       NOT NULL,
  systems       text[]       DEFAULT '{}',
  shared        boolean      NOT NULL DEFAULT false,
  updated_by    uuid         REFERENCES users(id),
  updated_at    timestamptz  NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_flowchart_drafts_shared
  ON flowchart_drafts(process_id)
  WHERE shared = true;
