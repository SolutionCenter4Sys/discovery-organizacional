---
phase: 60-catalogo-sla-por-servico
plan: 02
subsystem: catalog
tags: [sla, catalog-ui, api, audit, compose]

requires:
  - phase: 60-01
    provides: CatalogSlaUnidade, formatSla, migration 025
provides:
  - Catalog CRUD + API for typed SLA
  - Form S1 + column S2
  - compose/search includes tipado
affects: [60-03]

tech-stack:
  added: []
  patterns: [normalizeSlaPair, generic-audit-update]

key-files:
  created: []
  modified:
    - src/lib/db/catalog-services-queries.ts
    - src/lib/db/catalog-services-queries.test.ts
    - src/lib/catalog/compose-service-document.ts
    - src/lib/catalog/compose-service-document.test.ts
    - src/app/api/catalog/services/route.ts
    - src/app/api/catalog/services/[id]/route.ts
    - src/components/catalog/catalog-services-tab.tsx
    - .cursor/docs/api/catalog.md

key-decisions:
  - "normalizeSlaPair before DB on create (fail-fast)"
  - "No sla_changed audit action (D-07)"

requirements-completed: [SLA-01, SLA-02, SLA-04]

completed: 2026-07-31
---

# Plan 60-02 Summary

Typed SLA wired end-to-end on catalog services (persist, search compose, API, UI).

## Self-Check: PASSED

- [x] ALLOWED_UPDATE includes sla_valor/sla_unidade; no sla_changed
- [x] Vitest catalog-services-queries + compose + sla — 29 passed
- [x] Routes map sla_valor/sla_unidade; docs mention enum
- [x] UI: `SLA (valor)`, column `SLA`, formatSla, pair validation

## Commits

- `8a7f97b9f` feat(60-02): wire typed SLA through catalog CRUD, compose, API and UI
