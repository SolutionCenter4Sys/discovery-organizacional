-- ============================================================
-- Seed manual da organização (Foursys org #1)
-- ============================================================
-- Ordem de deploy:
--   1. npm run migrate          (aplica 016_organizations)
--   2. Executar ESTE script     (psql ou cliente SQL)
--   3. Copiar o UUID retornado para .env como ORG_ID=
--   4. npm run migrate          (aplica 017+ catálogo)
--
-- NÃO incluir auto-seed na migration 016 (D-01).
-- ============================================================

-- Substitua pelo UUID desejado ou use gen_random_uuid() e copie o resultado:
INSERT INTO organizations (id, name, slug)
VALUES (
  gen_random_uuid(),
  'Foursys',
  'foursys'
)
ON CONFLICT (slug) DO NOTHING
RETURNING id, name, slug;
