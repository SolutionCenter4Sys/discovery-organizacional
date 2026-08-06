-- ============================================================
-- 018_02_catalog_backfill_systems.sql
-- Backfill catalog_systems from process_flowcharts.systems[]
-- ============================================================

DO $$
DECLARE
  v_org_id UUID;
BEGIN
  SELECT id INTO STRICT v_org_id FROM organizations ORDER BY created_at LIMIT 1;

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
