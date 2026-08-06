-- ============================================================
-- 017_catalog_responsibles.sql (plan 04-04)
-- ============================================================

CREATE TABLE IF NOT EXISTS catalog_responsibles (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name             TEXT NOT NULL,
  email            TEXT,
  area_id          UUID REFERENCES catalog_areas(id) ON DELETE SET NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_catalog_responsibles_org_area
  ON catalog_responsibles (organization_id, area_id);

DROP TRIGGER IF EXISTS catalog_responsibles_updated_at ON catalog_responsibles;
CREATE TRIGGER catalog_responsibles_updated_at
  BEFORE UPDATE ON catalog_responsibles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();
