-- ============================================================
-- 024_campaigns_catalog_area_link.sql
-- Liga campaigns → catalog_areas; sincroniza áreas faltantes; backfill FK.
-- ============================================================

ALTER TABLE campaigns
  ADD COLUMN IF NOT EXISTS catalog_area_id UUID REFERENCES catalog_areas(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_campaigns_catalog_area_id
  ON campaigns (catalog_area_id)
  WHERE catalog_area_id IS NOT NULL;

-- Áreas de campanha que ainda não existem no catálogo (preferir name; fallback area)
INSERT INTO catalog_areas (organization_id, name)
SELECT DISTINCT
  c.organization_id,
  trim(COALESCE(NULLIF(trim(c.name), ''), NULLIF(trim(c.area), ''), 'Área sem nome'))
FROM campaigns c
WHERE c.organization_id IS NOT NULL
  AND trim(COALESCE(NULLIF(trim(c.name), ''), NULLIF(trim(c.area), ''), '')) <> ''
  AND NOT EXISTS (
    SELECT 1 FROM catalog_areas a
    WHERE a.organization_id = c.organization_id
      AND lower(trim(a.name)) = lower(trim(
        COALESCE(NULLIF(trim(c.name), ''), NULLIF(trim(c.area), ''), 'Área sem nome')
      ))
  );

-- Vincula campanhas existentes por nome normalizado
UPDATE campaigns c
SET catalog_area_id = a.id
FROM catalog_areas a
WHERE c.organization_id IS NOT NULL
  AND a.organization_id = c.organization_id
  AND c.catalog_area_id IS NULL
  AND lower(trim(a.name)) = lower(trim(
    COALESCE(NULLIF(trim(c.name), ''), NULLIF(trim(c.area), ''), '')
  ))
  AND trim(COALESCE(NULLIF(trim(c.name), ''), NULLIF(trim(c.area), ''), '')) <> '';
