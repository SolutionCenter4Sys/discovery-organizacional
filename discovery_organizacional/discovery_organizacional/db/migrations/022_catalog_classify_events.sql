-- ============================================================
-- 022_catalog_classify_events.sql (Phase 54 — AIR-02/03)
-- ============================================================

CREATE TABLE IF NOT EXISTS catalog_classify_events (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  area_id          UUID REFERENCES catalog_areas(id) ON DELETE SET NULL,
  utterance        TEXT NOT NULL,
  status           TEXT NOT NULL
                   CHECK (status IN ('matched', 'needs_clarification', 'no_match', 'out_of_scope')),
  confidence       TEXT NOT NULL
                   CHECK (confidence IN ('high', 'medium', 'low', 'none')),
  service_id       UUID REFERENCES catalog_services(id) ON DELETE SET NULL,
  candidate_ids    UUID[] NOT NULL DEFAULT '{}',
  actor_user_id    UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_catalog_classify_events_org_created
  ON catalog_classify_events (organization_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_catalog_classify_events_status
  ON catalog_classify_events (organization_id, status);
