---
phase: 16-contrato-em-camadas
plan: "01"
subsystem: import
tags: [import-graph, annotations, zod, backward-compat]

requires: []
provides:
  - ImportAnnotationKind e ImportAnnotation em types.ts
  - annotations? opcional em ImportGraph
  - visionAnnotationSchema + annotations em visionGraphLlmSchema
affects:
  - phase-17-extractor-contextual
  - phase-18-normalizer-fidelidade
  - phase-19-golden-persist-ncia

tech-stack:
  added: []
  patterns:
    - "Union literal contextual — extensível por adição"
    - "Campo annotations? opcional no final de ImportGraph (backward-compat)"

key-files:
  created: []
  modified:
    - src/lib/import/types.ts
    - src/lib/import/index.ts
    - src/lib/import/extractors/vision-schema.ts
    - src/lib/import/types.test.ts
    - src/lib/import/extractors/vision-schema.test.ts

key-decisions:
  - "attachToNodeId resolvido na Phase 18 — opcional na extração"
  - "bbox reutiliza ImportBBox existente — sem tipo duplicado"

requirements-completed: [LAY-04]

duration: 15min
completed: 2026-06-25
---

# Phase 16 Plan 01: Contrato em Camadas Summary

**`ImportAnnotation` + `annotations?` em `ImportGraph` e schema Zod vision estendidos de forma backward-compatible — extractors legados inalterados (LAY-04).**

## Performance

- 2 tasks TDD, ~15 min
- 6 novos testes (2 types + 4 vision-schema)

## Accomplishments

- `ImportAnnotationKind = "contextual"` e `ImportAnnotation` com `text`, `kind`, `attachToNodeId?`, `bbox?`
- `ImportGraph.annotations?: ImportAnnotation[]` como último campo opcional
- `visionAnnotationSchema` espelhando tipo TS; `visionGraphLlmSchema` com `annotations` optional
- Re-export via barrel `@/lib/import`

## Verification

- `npm test -- src/lib/import/types.test.ts src/lib/import/extractors/vision-schema.test.ts` — 21/21 PASS
- Extractors legados compilam (campo opcional não quebra tipos)
