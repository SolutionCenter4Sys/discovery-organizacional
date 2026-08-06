-- ============================================================
-- 017_catalog_entities.sql (partial — areas only; plan 04-02)
-- Phase 4 — catalog_areas + campaigns.organization_id nullable
-- ============================================================

CREATE TABLE IF NOT EXISTS catalog_areas (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name             TEXT NOT NULL,
  code             TEXT,
  color            TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uniq_catalog_areas_org_name_ci
  ON catalog_areas (organization_id, lower(trim(name)));

CREATE INDEX IF NOT EXISTS idx_catalog_areas_org ON catalog_areas(organization_id);

DROP TRIGGER IF EXISTS catalog_areas_updated_at ON catalog_areas;
CREATE TRIGGER catalog_areas_updated_at
  BEFORE UPDATE ON catalog_areas
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

ALTER TABLE campaigns
  ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES organizations(id);
