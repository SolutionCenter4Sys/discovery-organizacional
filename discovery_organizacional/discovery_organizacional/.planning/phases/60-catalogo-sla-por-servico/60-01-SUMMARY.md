---
phase: 60-catalogo-sla-por-servico
plan: 01
subsystem: database
tags: [sla, catalog, tokens, postgres, vitest]

requires: []
provides:
  - Migration 025 typed SLA + demand snapshot columns
  - CatalogSlaUnidade + CatalogService/TokensDemand contracts
  - Pure helpers formatSla / computeSlaDueAt / isSlaOverdue / resolveEffectiveSla
affects: [60-02, 60-03, 63]

tech-stack:
  added: []
  patterns: [pure-domain-helper, nullable-pair-CHECK, snapshot-on-create-prep]

key-files:
  created:
    - db/migrations/025_catalog_service_sla.sql
    - src/lib/catalog/sla.ts
    - src/lib/catalog/sla.test.ts
  modified:
    - src/types/catalog.ts
    - src/types/tokens.ts
    - src/lib/catalog/sync-service-search-index.test.ts

key-decisions:
  - "Enum R-01: horas_corridas | dias_corridos | dias_uteis (sem horas_uteis)"
  - "dias_uteis pula sáb/dom apenas — sem feriados BR"
  - "Pair CHECK: ambos null ou ambos not null"

patterns-established:
  - "SLA domain stays pure (no pool/react) in src/lib/catalog/sla.ts"

requirements-completed: [SLA-02, SLA-03, SLA-04]

duration: ~
completed: 2026-07-31
---

# Plan 60-01 Summary

Foundation for Phase 60: schema + TS contracts + pure SLA math.

## What shipped

- `025_catalog_service_sla.sql` — `catalog_services.sla_valor/sla_unidade` + pair CHECK; `tokens_demands` snapshot cols including `sla_due_at`
- Types: `CatalogSlaUnidade`; fields on `CatalogService` / `TokensDemand`
- Helper + 15 Vitest cases (format, due, overdue D-01, inheritance D-06)
- `npm run migrate` applied `025_catalog_service_sla.sql` successfully

## Self-Check: PASSED

- [x] Migration contains enum + `catalog_services_sla_pair_chk` + `sla_due_at`; no `horas_uteis`
- [x] `CatalogSlaUnidade` / `sla_due_at` in types; FSM union unchanged
- [x] `npx vitest run src/lib/catalog/sla.test.ts` — 15 passed
- [x] Migrate output: `ok 025_catalog_service_sla.sql`

## Commits

- `a7052f395` feat(60-01): add SLA schema and TypeScript contracts
- `b7cb86ff9` feat(60-01): add pure SLA domain helper and unit tests
