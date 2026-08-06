# Phase 62 Research — Formulário de qualificação

**Date:** 2026-07-31

## Shape

- `catalog_services.qualification_schema JSONB` — array `{ id, type, label, required, options? }`
- Types V1: `text|select|boolean|number` (D-03)
- Migrate `perguntas_qualificacao` string[] → fields type=text required=true
- `tokens_demands.qualification_schema_snapshot`, `qualification_answers`, `qualification_incomplete` boolean (D-01 soft gate)

## Waves

1. Migration 027 + types + normalize helpers + tests  
2. Catalog builder UI + Tokens render/snapshot on create + docs  

## Soft gate

Create always allowed; if any required missing → `qualification_incomplete=true`.
