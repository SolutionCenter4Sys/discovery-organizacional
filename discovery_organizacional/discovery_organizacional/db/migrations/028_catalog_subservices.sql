-- ============================================================
-- 028_catalog_subservices.sql
-- Phase 63 — hierarquia 1 nível (pai → filhos).
-- ============================================================

ALTER TABLE catalog_services
  ADD COLUMN IF NOT EXISTS parent_service_id UUID NULL
    REFERENCES catalog_services(id) ON DELETE CASCADE;

COMMENT ON COLUMN catalog_services.parent_service_id IS
  'Phase 63: FK para serviço-pai (máx. 1 nível). NULL = raiz.';

-- Complexidade opcional: NULL = agrupador (pai); P/M/G = executável
ALTER TABLE catalog_services
  ALTER COLUMN complexidade DROP NOT NULL,
  ALTER COLUMN complexidade DROP DEFAULT;

ALTER TABLE catalog_services
  DROP CONSTRAINT IF EXISTS catalog_services_complexidade_check;

ALTER TABLE catalog_services
  ADD CONSTRAINT catalog_services_complexidade_check
  CHECK (complexidade IS NULL OR complexidade IN ('P', 'M', 'G'));

-- Filho exige P/M/G; profundidade 1 (pai não pode ter pai) via trigger
CREATE OR REPLACE FUNCTION catalog_services_parent_depth_check()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.parent_service_id IS NOT NULL THEN
    IF NEW.complexidade IS NULL OR NEW.complexidade NOT IN ('P', 'M', 'G') THEN
      RAISE EXCEPTION 'Subserviço exige complexidade P, M ou G';
    END IF;
    IF EXISTS (
      SELECT 1 FROM catalog_services p
      WHERE p.id = NEW.parent_service_id
        AND p.parent_service_id IS NOT NULL
    ) THEN
      RAISE EXCEPTION 'Hierarquia limitada a 1 nível';
    END IF;
    IF NEW.parent_service_id = NEW.id THEN
      RAISE EXCEPTION 'Serviço não pode ser pai de si mesmo';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS catalog_services_parent_depth ON catalog_services;
CREATE TRIGGER catalog_services_parent_depth
  BEFORE INSERT OR UPDATE OF parent_service_id, complexidade
  ON catalog_services
  FOR EACH ROW EXECUTE FUNCTION catalog_services_parent_depth_check();

CREATE INDEX IF NOT EXISTS idx_catalog_services_parent
  ON catalog_services (parent_service_id)
  WHERE parent_service_id IS NOT NULL;

-- Nome único por (org, area, parent) — irmãos distintos; pais distintos
DROP INDEX IF EXISTS uniq_catalog_services_org_area_nome_ci;
CREATE UNIQUE INDEX IF NOT EXISTS uniq_catalog_services_org_area_parent_nome_ci
  ON catalog_services (
    organization_id,
    area_id,
    COALESCE(parent_service_id, '00000000-0000-0000-0000-000000000000'::uuid),
    lower(trim(nome))
  )
  WHERE ativo = true;
