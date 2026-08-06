-- ============================================================
-- 027_qualification_form.sql
-- Phase 62 — formulário tipado + snapshot na demanda.
-- ============================================================

ALTER TABLE catalog_services
  ADD COLUMN IF NOT EXISTS qualification_schema JSONB NOT NULL DEFAULT '[]'::jsonb;

COMMENT ON COLUMN catalog_services.qualification_schema IS
  'Phase 62 schema tipado [{id,type,label,required,options?}]; perguntas_qualificacao legado';

-- Backfill from perguntas_qualificacao (text required)
UPDATE catalog_services s
SET qualification_schema = sub.schema
FROM (
  SELECT
    id,
    COALESCE(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'id', gen_random_uuid()::text,
            'type', 'text',
            'label', q,
            'required', true
          )
        )
        FROM unnest(perguntas_qualificacao) AS q
        WHERE trim(q) <> ''
      ),
      '[]'::jsonb
    ) AS schema
  FROM catalog_services
) sub
WHERE s.id = sub.id
  AND s.qualification_schema = '[]'::jsonb
  AND cardinality(s.perguntas_qualificacao) > 0;

ALTER TABLE tokens_demands
  ADD COLUMN IF NOT EXISTS qualification_schema_snapshot JSONB,
  ADD COLUMN IF NOT EXISTS qualification_answers JSONB,
  ADD COLUMN IF NOT EXISTS qualification_incomplete BOOLEAN NOT NULL DEFAULT false;
