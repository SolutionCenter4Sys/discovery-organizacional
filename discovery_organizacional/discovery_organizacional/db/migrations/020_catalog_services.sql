-- ============================================================
-- 020_catalog_services.sql (Phase 52 — CAT-01..06)
-- Serviços de catálogo + N:N + auditoria. Sem embeddings/vector (Phase 53).
-- ============================================================

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE IF NOT EXISTS catalog_services (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id         UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  area_id                 UUID NOT NULL REFERENCES catalog_areas(id) ON DELETE RESTRICT,
  tipo_servico            TEXT NOT NULL,
  nome                    TEXT NOT NULL,
  descricao               TEXT NOT NULL DEFAULT '',
  entregavel_valor        TEXT,
  custo_tokens            INT NULL,
  complexidade            CHAR(1) NOT NULL DEFAULT 'M'
                          CHECK (complexidade IN ('P', 'M', 'G')),
  complexidade_label      TEXT,
  frases_gatilho          TEXT[] NOT NULL DEFAULT '{}',
  perguntas_qualificacao  TEXT[] NOT NULL DEFAULT '{}',
  parametros              JSONB NOT NULL DEFAULT '[]'::jsonb,
  entregaveis_totais      JSONB NOT NULL DEFAULT '[]'::jsonb,
  sla_text                TEXT,
  ativo                   BOOLEAN NOT NULL DEFAULT true,
  search_text             TEXT NOT NULL DEFAULT '',
  search_tsv              tsvector GENERATED ALWAYS AS (
                            to_tsvector('portuguese', coalesce(search_text, ''))
                          ) STORED,
  content_hash            TEXT,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uniq_catalog_services_org_area_nome_ci
  ON catalog_services (organization_id, area_id, lower(trim(nome)))
  WHERE ativo = true;

CREATE INDEX IF NOT EXISTS idx_catalog_services_org_ativo
  ON catalog_services (organization_id)
  WHERE ativo = true;

CREATE INDEX IF NOT EXISTS idx_catalog_services_area
  ON catalog_services (organization_id, area_id);

CREATE INDEX IF NOT EXISTS idx_catalog_services_tipo
  ON catalog_services (organization_id, tipo_servico);

CREATE INDEX IF NOT EXISTS idx_catalog_services_complexidade
  ON catalog_services (organization_id, complexidade);

CREATE INDEX IF NOT EXISTS idx_catalog_services_search_tsv
  ON catalog_services USING GIN (search_tsv);

CREATE INDEX IF NOT EXISTS idx_catalog_services_gatilhos
  ON catalog_services USING GIN (frases_gatilho);

CREATE INDEX IF NOT EXISTS idx_catalog_services_search_trgm
  ON catalog_services USING GIN (search_text gin_trgm_ops);

DROP TRIGGER IF EXISTS catalog_services_updated_at ON catalog_services;
CREATE TRIGGER catalog_services_updated_at
  BEFORE UPDATE ON catalog_services
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TABLE IF NOT EXISTS catalog_service_systems (
  service_id UUID NOT NULL REFERENCES catalog_services(id) ON DELETE CASCADE,
  system_id  UUID NOT NULL REFERENCES catalog_systems(id) ON DELETE CASCADE,
  PRIMARY KEY (service_id, system_id)
);

CREATE INDEX IF NOT EXISTS idx_catalog_service_systems_system
  ON catalog_service_systems (system_id);

CREATE TABLE IF NOT EXISTS catalog_service_processes (
  service_id UUID NOT NULL REFERENCES catalog_services(id) ON DELETE CASCADE,
  process_id UUID NOT NULL REFERENCES processes(id) ON DELETE CASCADE,
  PRIMARY KEY (service_id, process_id)
);

CREATE INDEX IF NOT EXISTS idx_catalog_service_processes_process
  ON catalog_service_processes (process_id);

CREATE TABLE IF NOT EXISTS catalog_service_audit (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  service_id       UUID NOT NULL REFERENCES catalog_services(id) ON DELETE CASCADE,
  actor_user_id    UUID REFERENCES users(id) ON DELETE SET NULL,
  action           TEXT NOT NULL CHECK (action IN ('create', 'update', 'soft_delete')),
  before_json      JSONB,
  after_json       JSONB,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_catalog_service_audit_service
  ON catalog_service_audit (service_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_catalog_service_audit_org
  ON catalog_service_audit (organization_id, created_at DESC);
