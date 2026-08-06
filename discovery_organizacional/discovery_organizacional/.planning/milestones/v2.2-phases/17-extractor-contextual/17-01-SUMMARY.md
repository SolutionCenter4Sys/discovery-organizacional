---
phase: 17-extractor-contextual
plan: 01
subsystem: import
tags: [pdf-fusion, vitest, rhombus, IMP-03]

requires:
  - phase: 16-contrato-em-camadas
    provides: ImportAnnotation kind contextual + annotations? no ImportGraph
provides:
  - dropSpuriousNodes exceção rhombus label vazio (IMP-03)
  - Fixture pdf-fusion-segregate-spans.json
  - Scaffold pdf-fusion-segregate.test.ts
affects: [17-02, pdf-fusion-segregate]

tech-stack:
  added: []
  patterns:
    - "Rhombus vazio preservado antes de segregação"
    - "Fixture spans offline para segregação"

key-files:
  created:
    - src/lib/import/__fixtures__/pdf-fusion-segregate-spans.json
    - src/lib/import/extractors/pdf-fusion-segregate.test.ts
  modified:
    - src/lib/import/extractors/pdf-fusion-merge.ts
    - src/lib/import/extractors/pdf-fusion.test.ts

key-decisions:
  - "ImportAnnotation smoke usa kind contextual sem id (contrato Phase 16)"

requirements-completed: [IMP-03]

duration: 12min
completed: 2026-06-25
---

# Phase 17 Plan 01: Wave 0 Summary

**IMP-03 rhombus vazio preservado em dropSpuriousNodes; fixture spans e harness segregate prontos**

## Accomplishments
- Verificado contrato Phase 16 (`ImportAnnotation`, `annotations?`)
- `dropSpuriousNodes` preserva losangos com label vazio
- Fixture JSON + testes scaffold segregate criados

## Deviations from Plan

None - plan executed exactly as written (kind `contextual` em vez de `comment` conforme contrato Phase 16).

## Self-Check: PASSED
