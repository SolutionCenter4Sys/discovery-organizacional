---
phase: 13-handles-inteligentes
plan: "02"
subsystem: ui
tags: [react-flow, handles, diamond, bpm, vitest]

requires:
  - phase: 13-handles-inteligentes
    provides: CONN-04 hover-only handles montados no node-frame
provides:
  - getHandlePlacement(shape, side) com coords % por shape
  - renderHandle em node-frame com transform translate(-50%, -50%)
  - 8 handle IDs preservados
affects:
  - editor-canvas
  - import-visual-fidelity

tech-stack:
  added: []
  patterns:
    - "Coordenadas % sincronizadas com clipPath shapeMetaFor"
    - "rect/card retornam null → posição default React Flow"

key-files:
  created:
    - src/lib/flowchart/node-handle-positions.ts
    - src/lib/flowchart/node-handle-positions.test.ts
  modified:
    - src/components/processes/flowchart/editor/node-types/node-frame.tsx

key-decisions:
  - "transform translate(-50%, -50%) centraliza handle no ponto % customizado"

patterns-established:
  - "CONN-05: diamond vértices 50/0, 100/50; parallelogram midpoints do polígono"

requirements-completed: [CONN-05]

duration: 15min
completed: 2026-06-24
---

# Phase 13 Plan 02: Handle Placement Summary

**Handles diamond/parallelogram/circle alinhados ao shape visível via coordenadas % e getHandlePlacement**

## Performance

- **Duration:** 15 min
- **Started:** 2026-06-24T13:10:00Z
- **Completed:** 2026-06-24T13:25:00Z
- **Tasks:** 2
- **Files modified:** 3

## Accomplishments

- Lib `getHandlePlacement` com coords canônicas per 13-UI-SPEC
- 7 testes Vitest cobrindo diamond, parallelogram, circle, rect/card null
- `renderHandle` em node-frame preserva 8 IDs e integração CONN-04

## Task Commits

1. **Task 1: Lib node-handle-positions + testes** - `4f86ad8ec` (test)
2. **Task 2: Aplicar placements em node-frame** - `3aba781db` (feat)

## Files Created/Modified

- `src/lib/flowchart/node-handle-positions.ts` - Coords % por shape BPM
- `src/lib/flowchart/node-handle-positions.test.ts` - 7 behaviors
- `src/components/processes/flowchart/editor/node-types/node-frame.tsx` - renderHandle helper

## Decisions Made

None - followed plan as specified

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- CONN-05 completo; UAT manual para vértices do losango pós-resize
- Phase 14 (EDGE-10) pode prosseguir sem conflito com handles

---
*Phase: 13-handles-inteligentes*
*Completed: 2026-06-24*

## Self-Check: PASSED

- `src/lib/flowchart/node-handle-positions.ts` — FOUND
- Commit `4f86ad8ec` — FOUND
- Commit `3aba781db` — FOUND
