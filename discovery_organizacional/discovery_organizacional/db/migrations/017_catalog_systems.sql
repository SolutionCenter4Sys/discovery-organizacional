-- ============================================================
-- 017_catalog_systems.sql (plan 04-03)
-- ============================================================

CREATE TABLE IF NOT EXISTS catalog_systems (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name             TEXT NOT NULL,
  icon_key         TEXT NOT NULL DEFAULT 'Database',
  description      TEXT NOT NULL DEFAULT '',
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uniq_catalog_systems_org_name_ci
  ON catalog_systems (organization_id, lower(trim(name)));

CREATE INDEX IF NOT EXISTS idx_catalog_systems_org ON catalog_systems(organization_id);

DROP TRIGGER IF EXISTS catalog_systems_updated_at ON catalog_systems;
CREATE TRIGGER catalog_systems_updated_at
  BEFORE UPDATE ON catalog_systems
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();
