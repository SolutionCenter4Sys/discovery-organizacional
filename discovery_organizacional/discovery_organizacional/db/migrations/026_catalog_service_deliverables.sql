-- ============================================================
-- 026_catalog_service_deliverables.sql
-- Phase 61 — N entregáveis por serviço (SoT em tabela filha).
-- ============================================================

CREATE TABLE IF NOT EXISTS catalog_service_deliverables (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id        UUID NOT NULL REFERENCES catalog_services(id) ON DELETE CASCADE,
  organization_id   UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  nome              TEXT NOT NULL,
  descricao         TEXT NOT NULL DEFAULT '',
  metrica           TEXT,
  unidade           TEXT,
  custo_tokens      INT NULL CHECK (custo_tokens IS NULL OR custo_tokens >= 0),
  sla_valor         INT NULL CHECK (sla_valor IS NULL OR sla_valor > 0),
  sla_unidade       TEXT NULL CHECK (
                      sla_unidade IS NULL
                      OR sla_unidade IN ('horas_corridas', 'dias_corridos', 'dias_uteis')
                    ),
  sla_text          TEXT,
  sort_order        INT NOT NULL DEFAULT 0,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT catalog_deliverables_sla_pair_chk CHECK (
    (sla_valor IS NULL AND sla_unidade IS NULL)
    OR (sla_valor IS NOT NULL AND sla_unidade IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_catalog_deliverables_service_order
  ON catalog_service_deliverables (service_id, sort_order);

CREATE INDEX IF NOT EXISTS idx_catalog_deliverables_org
  ON catalog_service_deliverables (organization_id);

COMMENT ON TABLE catalog_service_deliverables IS
  'Phase 61 SoT de entregáveis; catalog_services.entregavel_valor é legado';
COMMENT ON COLUMN catalog_services.entregavel_valor IS
  'LEGADO Phase 61 — migrado para catalog_service_deliverables; não usar como SoT';

-- Backfill a partir de entregavel_valor
INSERT INTO catalog_service_deliverables (
  service_id, organization_id, nome, descricao, custo_tokens, sort_order
)
SELECT
  s.id,
  s.organization_id,
  trim(s.entregavel_valor),
  '',
  s.custo_tokens,
  0
FROM catalog_services s
WHERE s.entregavel_valor IS NOT NULL
  AND trim(s.entregavel_valor) <> ''
  AND NOT EXISTS (
    SELECT 1 FROM catalog_service_deliverables d
    WHERE d.service_id = s.id
      AND lower(trim(d.nome)) = lower(trim(s.entregavel_valor))
  );

-- Best-effort: entregaveis_totais como array JSON de strings
INSERT INTO catalog_service_deliverables (
  service_id, organization_id, nome, descricao, sort_order
)
SELECT
  s.id,
  s.organization_id,
  trim(elem),
  '',
  100 + ord.ordinality::int
FROM catalog_services s
CROSS JOIN LATERAL jsonb_array_elements_text(
  CASE
    WHEN jsonb_typeof(s.entregaveis_totais) = 'array' THEN s.entregaveis_totais
    ELSE '[]'::jsonb
  END
) WITH ORDINALITY AS ord(elem, ordinality)
WHERE trim(elem) <> ''
  AND jsonb_typeof(s.entregaveis_totais) = 'array'
  AND jsonb_typeof(s.entregaveis_totais -> 0) = 'string'
  AND NOT EXISTS (
    SELECT 1 FROM catalog_service_deliverables d
    WHERE d.service_id = s.id
      AND lower(trim(d.nome)) = lower(trim(elem))
  );
