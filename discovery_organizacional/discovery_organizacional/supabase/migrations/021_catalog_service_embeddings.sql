-- ============================================================
-- 021_catalog_service_embeddings.sql (Phase 53 — AIR-01) — espelho
-- ============================================================

CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS catalog_service_embeddings (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  service_id       UUID NOT NULL REFERENCES catalog_services(id) ON DELETE CASCADE,
  chunk_kind       TEXT NOT NULL DEFAULT 'primary'
                   CHECK (chunk_kind IN ('primary', 'trigger')),
  model            TEXT NOT NULL,
  dimensions       INT NOT NULL,
  content_hash     TEXT NOT NULL,
  embedding        vector(1536) NOT NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (service_id, chunk_kind, model)
);

CREATE INDEX IF NOT EXISTS idx_catalog_service_embeddings_org
  ON catalog_service_embeddings (organization_id);

CREATE INDEX IF NOT EXISTS idx_catalog_service_embeddings_hnsw
  ON catalog_service_embeddings
  USING hnsw (embedding vector_cosine_ops)
  WHERE chunk_kind = 'primary';
