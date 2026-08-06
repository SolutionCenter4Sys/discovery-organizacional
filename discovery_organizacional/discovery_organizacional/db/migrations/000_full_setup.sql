-- ============================================================
-- Discovery Organizacional — Setup completo (PostgreSQL puro)
-- Substitui a execução sequencial das migrations 001 a 004.
-- Idempotente: pode ser rodado em banco vazio ou já existente.
-- ============================================================

-- ============================================================
-- 1. Enums
-- ============================================================
DO $$ BEGIN
  CREATE TYPE campaign_status AS ENUM ('draft', 'active', 'completed', 'archived');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE process_status AS ENUM ('pending', 'in_progress', 'completed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE automation_coverage AS ENUM ('low', 'medium', 'high');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ============================================================
-- 2. campaigns
-- created_by é UUID livre (sem FK p/ auth.users — compatível c/ PG puro)
-- ============================================================
CREATE TABLE IF NOT EXISTS campaigns (
  id          UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
  name        TEXT            NOT NULL,
  area        TEXT            NOT NULL,
  description TEXT            DEFAULT '',
  status      campaign_status NOT NULL DEFAULT 'draft',
  slug        TEXT            UNIQUE,
  mode        TEXT            DEFAULT 'deep'
                CHECK (mode IN ('quick', 'deep', 'import')),
  created_by  UUID,
  created_at  TIMESTAMPTZ     NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ     NOT NULL DEFAULT now()
);

-- ============================================================
-- 3. processes
-- ============================================================
CREATE TABLE IF NOT EXISTS processes (
  id                  UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id         UUID            NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  area_name           TEXT            NOT NULL DEFAULT '',
  sub_area_name       TEXT            NOT NULL DEFAULT '',
  process_name        TEXT            NOT NULL DEFAULT '',
  interviewee_name    TEXT            NOT NULL DEFAULT '',
  interviewee_contact TEXT            NOT NULL DEFAULT '',
  manager_name        TEXT            NOT NULL DEFAULT '',
  manager_contact     TEXT            NOT NULL DEFAULT '',
  status              process_status  NOT NULL DEFAULT 'pending',
  pipeline_stage      TEXT            DEFAULT 'identified'
                        CHECK (pipeline_stage IN ('identified', 'assessed', 'prioritized', 'approved', 'in_development', 'automated')),
  discovery_mode      TEXT            DEFAULT 'deep'
                        CHECK (discovery_mode IN ('quick', 'deep', 'import')),
  review_status       TEXT            DEFAULT 'pending_review'
                        CHECK (review_status IN ('pending_review', 'manager_reviewed', 'approved', 'needs_revision')),
  reviewer_notes      TEXT,
  created_at          TIMESTAMPTZ     NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ     NOT NULL DEFAULT now()
);

-- ============================================================
-- 4. responses
-- ============================================================
CREATE TABLE IF NOT EXISTS responses (
  id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  process_id          UUID        NOT NULL REFERENCES processes(id) ON DELETE CASCADE,
  question_number     INTEGER     NOT NULL,
  category            TEXT,
  question_key        TEXT        NOT NULL,
  answer              TEXT        NOT NULL DEFAULT '',
  score               SMALLINT    CHECK (score IS NULL OR (score BETWEEN 1 AND 5)),
  observations        TEXT,
  ai_suggested_score  SMALLINT    CHECK (ai_suggested_score IS NULL OR (ai_suggested_score BETWEEN 1 AND 5)),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (process_id, question_number)
);

-- ============================================================
-- 5. scores  (inclui colunas de business impact)
-- ============================================================
CREATE TABLE IF NOT EXISTS scores (
  id                        UUID                PRIMARY KEY DEFAULT gen_random_uuid(),
  process_id                UUID                NOT NULL REFERENCES processes(id) ON DELETE CASCADE,
  stability_score           NUMERIC(5,3)        NOT NULL DEFAULT 0,
  data_complexity_score     NUMERIC(5,3)        NOT NULL DEFAULT 0,
  info_quality_score        NUMERIC(5,3)        NOT NULL DEFAULT 0,
  bottleneck_score          NUMERIC(5,3)        NOT NULL DEFAULT 0,
  technology_score          NUMERIC(5,3)        NOT NULL DEFAULT 0,
  frequency_score           NUMERIC(5,3)        NOT NULL DEFAULT 0,
  automation_potential      NUMERIC(5,3)        NOT NULL DEFAULT 0,
  automation_coverage       automation_coverage NOT NULL DEFAULT 'low',
  fte_weekly                NUMERIC(12,6)       NOT NULL DEFAULT 0,
  fte_annual                NUMERIC(12,6)       NOT NULL DEFAULT 0,
  roi_annual                NUMERIC(14,2),
  business_impact_score     NUMERIC(5,3)        DEFAULT 0,
  time_to_market_score      SMALLINT            DEFAULT 0,
  error_reduction_score     SMALLINT            DEFAULT 0,
  compliance_risk_score     SMALLINT            DEFAULT 0,
  customer_experience_score SMALLINT            DEFAULT 0,
  scalability_score         SMALLINT            DEFAULT 0,
  priority_score            NUMERIC(5,3)        DEFAULT 0,
  calculated_at             TIMESTAMPTZ         NOT NULL DEFAULT now(),
  UNIQUE (process_id)
);

-- ============================================================
-- 6. documents
-- ============================================================
CREATE TABLE IF NOT EXISTS documents (
  id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  process_id     UUID        NOT NULL REFERENCES processes(id) ON DELETE CASCADE,
  file_name      TEXT        NOT NULL,
  file_url       TEXT        NOT NULL,
  extracted_text TEXT,
  uploaded_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================
-- 7. chat_messages
-- ============================================================
CREATE TABLE IF NOT EXISTS chat_messages (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  process_id UUID        NOT NULL REFERENCES processes(id) ON DELETE CASCADE,
  role       TEXT        NOT NULL CHECK (role IN ('user', 'assistant')),
  content    TEXT        NOT NULL,
  metadata   JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================
-- 8. Índices
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_campaigns_slug         ON campaigns(slug);
CREATE INDEX IF NOT EXISTS idx_processes_campaign     ON processes(campaign_id);
CREATE INDEX IF NOT EXISTS idx_responses_process      ON responses(process_id);
CREATE INDEX IF NOT EXISTS idx_scores_process         ON scores(process_id);
CREATE INDEX IF NOT EXISTS idx_documents_process      ON documents(process_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_process  ON chat_messages(process_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_created  ON chat_messages(process_id, created_at);

-- ============================================================
-- 9. Trigger: atualizar updated_at automaticamente
-- ============================================================
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS campaigns_updated_at ON campaigns;
CREATE TRIGGER campaigns_updated_at
  BEFORE UPDATE ON campaigns
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS processes_updated_at ON processes;
CREATE TRIGGER processes_updated_at
  BEFORE UPDATE ON processes
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- 10. Row Level Security
-- Habilitado nas 6 tabelas. Adicione policies conforme seu
-- modelo de autenticação (ex.: JWT claims, app role, etc.).
-- ============================================================
ALTER TABLE campaigns     ENABLE ROW LEVEL SECURITY;
ALTER TABLE processes     ENABLE ROW LEVEL SECURITY;
ALTER TABLE responses     ENABLE ROW LEVEL SECURITY;
ALTER TABLE scores        ENABLE ROW LEVEL SECURITY;
ALTER TABLE documents     ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;

-- Policy permissiva para o role da aplicação (ajuste o nome conforme seu setup).
-- Se ainda não criou o role, descomente e adapte:
-- CREATE ROLE app_user;

-- Exemplo: liberar tudo para o superuser / role proprietário
-- (em produção, substitua por policies baseadas em claims/JWT)
DO $$
DECLARE
  owner TEXT := current_user;
  pol   RECORD;
BEGIN
  FOR pol IN
    SELECT t.tbl, t.pol_name
    FROM (VALUES
      ('campaigns',     'owner_all_campaigns'),
      ('processes',     'owner_all_processes'),
      ('responses',     'owner_all_responses'),
      ('scores',        'owner_all_scores'),
      ('documents',     'owner_all_documents'),
      ('chat_messages', 'owner_all_chat_messages')
    ) AS t(tbl, pol_name)
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = current_schema()
        AND tablename  = pol.tbl
        AND policyname = pol.pol_name
    ) THEN
      EXECUTE format(
        'CREATE POLICY %I ON %I FOR ALL TO %I USING (true) WITH CHECK (true)',
        pol.pol_name, pol.tbl, owner
      );
    END IF;
  END LOOP;
END $$;
