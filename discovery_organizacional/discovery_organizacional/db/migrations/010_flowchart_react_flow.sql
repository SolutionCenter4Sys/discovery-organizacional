-- ============================================================
-- 010_flowchart_react_flow.sql
-- Épico 02 — Editor de Fluxograma (React Flow + Mermaid coexistindo)
-- Idempotente: pode ser rodada várias vezes sem efeito colateral.
-- ============================================================

-- ----------------------------------------------------------------------------
-- 1. Expandir process_flowcharts com o JSON do React Flow + metadados de origem
-- ----------------------------------------------------------------------------

ALTER TABLE process_flowcharts
  ADD COLUMN IF NOT EXISTS reactflow_json JSONB,
  ADD COLUMN IF NOT EXISTS source_type    TEXT
    CHECK (source_type IN ('ai','manual','miro','file','legacy')) DEFAULT 'ai',
  ADD COLUMN IF NOT EXISTS source_ref     JSONB,
  ADD COLUMN IF NOT EXISTS imported_at    TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS layout_mode    TEXT
    CHECK (layout_mode IN ('flow','swimlane','mindmap')) DEFAULT 'flow';

CREATE INDEX IF NOT EXISTS idx_process_flowcharts_source
  ON process_flowcharts(process_id, source_type);

-- ----------------------------------------------------------------------------
-- 2. Comentários por nó (Feature 02.03) — node_id NULL = comentário global
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS flow_node_comments (
  id                UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  flowchart_id      UUID         NOT NULL REFERENCES process_flowcharts(id) ON DELETE CASCADE,
  node_id           TEXT,
  text              TEXT         NOT NULL,
  type              TEXT         CHECK (type IN ('nota','regra_de_negocio','sla','excecao','pergunta')),
  source            TEXT         NOT NULL DEFAULT 'human'
                                 CHECK (source IN ('ai-generated','ai-reviewed','human')),
  author_id         UUID,
  references_jsonb  JSONB        NOT NULL DEFAULT '[]'::jsonb,
  created_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_flow_node_comments_flow
  ON flow_node_comments(flowchart_id);

CREATE INDEX IF NOT EXISTS idx_flow_node_comments_node
  ON flow_node_comments(flowchart_id, node_id);

DROP TRIGGER IF EXISTS flow_node_comments_updated_at ON flow_node_comments;
CREATE TRIGGER flow_node_comments_updated_at
  BEFORE UPDATE ON flow_node_comments
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

ALTER TABLE flow_node_comments ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE owner TEXT := current_user;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = current_schema()
      AND tablename  = 'flow_node_comments'
      AND policyname = 'owner_all_flow_node_comments'
  ) THEN
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR ALL TO %I USING (true) WITH CHECK (true)',
      'owner_all_flow_node_comments', 'flow_node_comments', owner
    );
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 3. Lanes (Feature 02.06)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS flow_lanes (
  id            UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  flowchart_id  UUID         NOT NULL REFERENCES process_flowcharts(id) ON DELETE CASCADE,
  area_id       UUID,
  label         TEXT         NOT NULL,
  order_index   INTEGER      NOT NULL,
  height_px     INTEGER      NOT NULL DEFAULT 160,
  lane_type     TEXT         NOT NULL DEFAULT 'area'
                             CHECK (lane_type IN ('area','actor','system')),
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_flow_lanes_flow
  ON flow_lanes(flowchart_id, order_index);

DROP TRIGGER IF EXISTS flow_lanes_updated_at ON flow_lanes;
CREATE TRIGGER flow_lanes_updated_at
  BEFORE UPDATE ON flow_lanes
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

ALTER TABLE flow_lanes ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE owner TEXT := current_user;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = current_schema()
      AND tablename  = 'flow_lanes'
      AND policyname = 'owner_all_flow_lanes'
  ) THEN
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR ALL TO %I USING (true) WITH CHECK (true)',
      'owner_all_flow_lanes', 'flow_lanes', owner
    );
  END IF;
END $$;
