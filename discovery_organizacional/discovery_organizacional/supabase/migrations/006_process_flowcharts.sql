-- ============================================================
-- 006_process_flowcharts.sql
-- Tabela versionada para o pipeline de agentes do fluxograma AS-IS.
-- Idempotente: pode ser rodada várias vezes sem efeito colateral.
-- ============================================================

DO $$ BEGIN
  CREATE TYPE process_flowchart_status AS ENUM (
    'insufficient',
    'coherent',
    'reviewing',
    'approved',
    'superseded'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS process_flowcharts (
  id                  UUID                     PRIMARY KEY DEFAULT gen_random_uuid(),
  process_id          UUID                     NOT NULL REFERENCES processes(id) ON DELETE CASCADE,
  version             INTEGER                  NOT NULL,
  status              process_flowchart_status NOT NULL DEFAULT 'insufficient',
  consolidated_input  JSONB                    NOT NULL DEFAULT '{}'::jsonb,  -- Agent 1
  coherence           JSONB,                                                  -- Agent 2
  review_form         JSONB,                                                  -- Agent 3
  review_answers      JSONB,                                                  -- respostas + info livre extra
  mermaid_definition  TEXT,                                                   -- Agent 5
  systems             TEXT[]                   NOT NULL DEFAULT '{}',
  approved_at         TIMESTAMPTZ,
  created_at          TIMESTAMPTZ              NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ              NOT NULL DEFAULT now(),
  UNIQUE (process_id, version)
);

CREATE INDEX IF NOT EXISTS idx_process_flowcharts_process
  ON process_flowcharts(process_id);

CREATE INDEX IF NOT EXISTS idx_process_flowcharts_status
  ON process_flowcharts(process_id, status);

-- Garante apenas uma versão "ativa" (não-superseded) por processo
CREATE UNIQUE INDEX IF NOT EXISTS uniq_process_flowcharts_active
  ON process_flowcharts(process_id)
  WHERE status <> 'superseded';

-- Trigger updated_at (mesmo padrão de migration 000)
DROP TRIGGER IF EXISTS process_flowcharts_updated_at ON process_flowcharts;
CREATE TRIGGER process_flowcharts_updated_at
  BEFORE UPDATE ON process_flowcharts
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

ALTER TABLE process_flowcharts ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE owner TEXT := current_user;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = current_schema()
      AND tablename  = 'process_flowcharts'
      AND policyname = 'owner_all_process_flowcharts'
  ) THEN
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR ALL TO %I USING (true) WITH CHECK (true)',
      'owner_all_process_flowcharts', 'process_flowcharts', owner
    );
  END IF;
END $$;
