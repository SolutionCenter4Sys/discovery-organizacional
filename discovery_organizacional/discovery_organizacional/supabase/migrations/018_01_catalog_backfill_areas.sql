-- ============================================================
-- 018_01_catalog_backfill_areas.sql
-- Backfill catalog_areas from campaigns.area (idempotent)
-- ============================================================

DO $$
DECLARE
  v_org_id UUID;
BEGIN
  SELECT id INTO STRICT v_org_id FROM organizations ORDER BY created_at LIMIT 1;

  INSERT INTO catalog_areas (organization_id, name)
  SELECT DISTINCT v_org_id, trim(c.area)
  FROM campaigns c
  WHERE trim(c.area) <> ''
    AND NOT EXISTS (
      SELECT 1 FROM catalog_areas a
      WHERE a.organization_id = v_org_id
        AND lower(trim(a.name)) = lower(trim(c.area))
    );

  UPDATE campaigns SET organization_id = v_org_id WHERE organization_id IS NULL;
END $$;
