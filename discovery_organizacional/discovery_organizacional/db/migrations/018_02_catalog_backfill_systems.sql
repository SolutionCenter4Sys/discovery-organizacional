-- ============================================================
-- 018_02_catalog_backfill_systems.sql
-- Backfill catalog_systems from process_flowcharts.systems[]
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

  INSERT INTO catalog_systems (organization_id, name)
  SELECT DISTINCT v_org_id, trim(s)
  FROM process_flowcharts pf, unnest(pf.systems) AS s
  WHERE pf.status <> 'superseded'
    AND trim(s) <> ''
    AND NOT EXISTS (
      SELECT 1 FROM catalog_systems cs
      WHERE cs.organization_id = v_org_id
        AND lower(trim(cs.name)) = lower(trim(s))
    );
END $$;
