---
phase: 17-extractor-contextual
plan: 02
subsystem: import
tags: [pdf-fusion, segregate, LAY-01, annotations]

requires:
  - phase: 17-extractor-contextual
    provides: fixture spans + rhombus fix wave 0
provides:
  - pdf-fusion-segregate.ts (segregateContextualTexts, isAnnotationText)
  - Wiring segregate em pdf-fusion.ts após fuseLabelsByText
  - Teste pipeline offline fuse→segregate→drop
affects: [17-03, 17-04, phase-18]

tech-stack:
  added: []
  patterns:
    - "Ordem invariante fuse → segregate → dropSpuriousNodes"
    - "annotations kind contextual sem attachToNodeId"

key-files:
  created:
    - src/lib/import/extractors/pdf-fusion-segregate.ts
  modified:
    - src/lib/import/extractors/pdf-fusion.ts
    - src/lib/import/extractors/pdf-fusion-merge.ts
    - src/lib/import/extractors/pdf-fusion-segregate.test.ts

key-decisions:
  - "inferAnnotationKind retorna sempre contextual (único literal Phase 16)"
  - "isAnnotationText checado antes de isNoiseText para capturar citações"

requirements-completed: [LAY-01, IMP-02, IMP-04]

duration: 18min
completed: 2026-06-25
---

# Phase 17 Plan 02: Wave 1 Summary

**Segregação determinística spans→annotations[] integrada no pipeline pdf-fusion após fusão Dice**

## Accomplishments
- `segregateContextualTexts` separa citações/bullets de nós de fluxo
- Pipeline produção encadeia segregação com warnings pt-BR
- Testes LAY-01 verdes offline incluindo pipeline encadeado

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Contract] kind contextual único**
- **Found during:** Task 1
- **Issue:** Plano mencionava kind `comment` e campo `id` — Phase 16 usa só `contextual` sem `id`
- **Fix:** `inferAnnotationKind` retorna `"contextual"`; annotations sem `id`

## Self-Check: PASSED
