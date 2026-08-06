-- ============================================================
-- 025_catalog_service_sla.sql
-- Phase 60 — SLA tipado no serviço + snapshot na demanda Tokens.
-- ============================================================

ALTER TABLE catalog_services
  ADD COLUMN IF NOT EXISTS sla_valor INT
    CHECK (sla_valor IS NULL OR sla_valor > 0),
  ADD COLUMN IF NOT EXISTS sla_unidade TEXT
    CHECK (
      sla_unidade IS NULL
      OR sla_unidade IN ('horas_corridas', 'dias_corridos', 'dias_uteis')
    );

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'catalog_services_sla_pair_chk'
  ) THEN
    ALTER TABLE catalog_services
      ADD CONSTRAINT catalog_services_sla_pair_chk
      CHECK (
        (sla_valor IS NULL AND sla_unidade IS NULL)
        OR (sla_valor IS NOT NULL AND sla_unidade IS NOT NULL)
      );
  END IF;
END $$;

COMMENT ON COLUMN catalog_services.sla_valor IS
  'SLA tipado; NULL = não cadastrado (filho herda do pai na Phase 63)';

ALTER TABLE tokens_demands
  ADD COLUMN IF NOT EXISTS sla_valor INT,
  ADD COLUMN IF NOT EXISTS sla_unidade TEXT,
  ADD COLUMN IF NOT EXISTS sla_text TEXT,
  ADD COLUMN IF NOT EXISTS sla_due_at TIMESTAMPTZ;
