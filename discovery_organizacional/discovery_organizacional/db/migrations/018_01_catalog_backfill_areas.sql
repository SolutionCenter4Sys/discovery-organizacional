-- ============================================================
-- 018_01_catalog_backfill_areas.sql
-- Backfill catalog_areas from campaigns.area (idempotent)
-- ============================================================

DO $$
DECLARE
  v_org_id UUID;
BEGIN
  INSERT INTO organizations (name, slug)
  VALUES ('Foursys', 'foursys')
  ON CONFLICT (slug) DO NOTHING;

  SELECT id INTO v_org_id FROM organizations WHERE slug = 'foursys';

  IF v_org_id IS NULL THEN
    SELECT id INTO v_org_id FROM organizations ORDER BY created_at LIMIT 1;
  END IF;

  IF v_org_id IS NULL THEN
    RAISE EXCEPTION 'catalog backfill: nenhuma organização disponível';
  END IF;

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
