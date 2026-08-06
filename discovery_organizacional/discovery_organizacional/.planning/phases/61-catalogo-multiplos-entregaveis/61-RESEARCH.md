# Phase 61 Research — Múltiplos entregáveis

**Date:** 2026-07-31  
**Status:** Ready for execute

## Recommendations

| Topic | Decision |
|-------|----------|
| SoT | Tabela `catalog_service_deliverables` (D-01) |
| Migration # | `026_catalog_service_deliverables.sql` |
| Legacy | `entregavel_valor` → 1ª linha (`nome`); `custo_tokens` do serviço copiado na 1ª linha se tipado; JSONB `entregaveis_totais` best-effort se array de strings/objetos com `nome` |
| SLA linha | `sla_valor`/`sla_unidade`/`sla_text` nullable; `resolveEffectiveSla(deliverable, service)` (D-04) |
| Tokens V1 | Pai `custo_tokens` permanece fallback; UI demanda mostra pacote + soma dos custos como hint; `tokens_demands.custo_tokens` continua campo único (sem ledger por linha nesta fase) |
| Sort | `sort_order INT` + reorder API/PATCH |

## Waves

1. Schema + types + queries CRUD + tests + migrate  
2. API nest `/api/catalog/services/[id]/deliverables` + UI lista ordenável + compose + handoff/docs  

## Pitfalls

- Pair CHECK SLA igual Phase 60  
- Org-scope via service join  
- Não dropar `entregavel_valor` ainda — marcar deprecated em docs; coluna permanece  
