-- ============================================================
-- 023_tokens_module.sql (Phase 55 — TOK-01..04)
-- Capacidade por área/mês; demands FSM; ledger append-only; saldo VIEW.
-- Catálogo NÃO referencia estas tabelas.
-- ============================================================

CREATE TABLE IF NOT EXISTS tokens_capacity (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  area_id           UUID NOT NULL REFERENCES catalog_areas(id) ON DELETE CASCADE,
  competencia       CHAR(7) NOT NULL
                    CHECK (competencia ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  capacity_tokens   INT NOT NULL CHECK (capacity_tokens >= 0),
  headcount         NUMERIC(8,2) NULL,
  notes             TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, area_id, competencia)
);

DROP TRIGGER IF EXISTS tokens_capacity_updated_at ON tokens_capacity;
CREATE TRIGGER tokens_capacity_updated_at
  BEFORE UPDATE ON tokens_capacity
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TABLE IF NOT EXISTS tokens_demands (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  area_id           UUID NOT NULL REFERENCES catalog_areas(id) ON DELETE RESTRICT,
  service_id        UUID REFERENCES catalog_services(id) ON DELETE SET NULL,
  title             TEXT NOT NULL,
  status            TEXT NOT NULL DEFAULT 'criada'
                    CHECK (status IN (
                      'criada', 'priorizada', 'executada', 'concluida', 'cancelada'
                    )),
  competencia       CHAR(7) NOT NULL
                    CHECK (competencia ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  custo_tokens      INT NOT NULL CHECK (custo_tokens >= 0),
  created_by        UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tokens_demands_org_status
  ON tokens_demands (organization_id, status);

CREATE INDEX IF NOT EXISTS idx_tokens_demands_area_comp
  ON tokens_demands (organization_id, area_id, competencia);

DROP TRIGGER IF EXISTS tokens_demands_updated_at ON tokens_demands;
CREATE TRIGGER tokens_demands_updated_at
  BEFORE UPDATE ON tokens_demands
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TABLE IF NOT EXISTS tokens_ledger (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  area_id           UUID NOT NULL REFERENCES catalog_areas(id) ON DELETE RESTRICT,
  competencia       CHAR(7) NOT NULL
                    CHECK (competencia ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  demand_id         UUID REFERENCES tokens_demands(id) ON DELETE SET NULL,
  entry_type        TEXT NOT NULL
                    CHECK (entry_type IN ('reserva', 'debito', 'estorno')),
  amount            INT NOT NULL CHECK (amount > 0),
  note              TEXT,
  created_by        UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
  -- append-only: sem UPDATE/DELETE de aplicação
);

CREATE INDEX IF NOT EXISTS idx_tokens_ledger_area_comp
  ON tokens_ledger (organization_id, area_id, competencia);

CREATE INDEX IF NOT EXISTS idx_tokens_ledger_demand
  ON tokens_ledger (demand_id);

-- Saldo derivado (sem tabela mutável)
CREATE OR REPLACE VIEW tokens_balances AS
SELECT
  c.organization_id,
  c.area_id,
  c.competencia,
  c.capacity_tokens,
  c.headcount,
  COALESCE(SUM(CASE WHEN l.entry_type = 'reserva' THEN l.amount ELSE 0 END), 0)::INT AS reserved_tokens,
  COALESCE(SUM(CASE WHEN l.entry_type = 'debito' THEN l.amount ELSE 0 END), 0)::INT AS consumed_tokens,
  COALESCE(SUM(CASE WHEN l.entry_type = 'estorno' THEN l.amount ELSE 0 END), 0)::INT AS estorno_tokens,
  (
    c.capacity_tokens
    - COALESCE(SUM(CASE WHEN l.entry_type = 'reserva' THEN l.amount ELSE 0 END), 0)
    - COALESCE(SUM(CASE WHEN l.entry_type = 'debito' THEN l.amount ELSE 0 END), 0)
    + COALESCE(SUM(CASE WHEN l.entry_type = 'estorno' THEN l.amount ELSE 0 END), 0)
  )::INT AS available_tokens
FROM tokens_capacity c
LEFT JOIN tokens_ledger l
  ON l.organization_id = c.organization_id
 AND l.area_id = c.area_id
 AND l.competencia = c.competencia
GROUP BY c.organization_id, c.area_id, c.competencia, c.capacity_tokens, c.headcount;
