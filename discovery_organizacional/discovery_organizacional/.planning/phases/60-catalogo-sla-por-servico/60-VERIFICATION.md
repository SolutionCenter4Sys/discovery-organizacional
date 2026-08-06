---
status: human_needed
phase: 60-catalogo-sla-por-servico
score: 4/4
verified: 2026-07-31
---

# Phase 60 Verification

## Goal

Analistas cadastram SLA tipado no serviço; catálogo e demanda exibem SLA; demanda mostra indicador de estouro informativo sem alterar FSM Tokens.

## Automated must-haves

| # | Truth | Evidence | Status |
|---|-------|----------|--------|
| 1 | Schema tipado + snapshot columns | `025_catalog_service_sla.sql` applied (`npm run migrate` → ok 025) | PASS |
| 2 | Helper overdue D-01 + inheritance stub | `src/lib/catalog/sla.ts` + 15 tests | PASS |
| 3 | Catalog CRUD/UI/API + audit genérico | queries whitelist, form `SLA (valor)`, coluna SLA, compose tipado | PASS |
| 4 | Demand snapshot + badge; FSM intacta | `createTokensDemand` snapshot; page `SLA estourado`; `transitionTokensDemand` sem gates SLA | PASS |

## Requirements SLA-01..04

| ID | Coverage | Status |
|----|----------|--------|
| SLA-01 | Form + API + normalizeSlaPair | PASS |
| SLA-02 | Coluna catálogo + snapshot/lista demanda | PASS |
| SLA-03 | Badge informativo `isSlaOverdue` | PASS |
| SLA-04 | Audit genérico update (sem sla_changed) | PASS |

## Test suite

```
npx vitest run src/lib/catalog/sla.test.ts \
  src/lib/catalog/compose-service-document.test.ts \
  src/lib/db/catalog-services-queries.test.ts \
  src/lib/db/tokens-queries.test.ts
→ 36 passed
```

Schema drift: none (migrate applied).

## Human verification required

1. `/catalog` → Serviços → criar/editar com valor+unidade+notas → coluna SLA formatada; audit after_json inclui sla_*.
2. Tokens ON → criar demanda com serviço tipado → lista mostra SLA ou badge; concluir remove badge vermelho.

## Gaps

None automated.
