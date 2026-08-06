---
phase: 14-intera-o-avan-ada-de-edges
plan: "03"
subsystem: ui
tags: [react-flow, label-offset, path-projection, vitest]

requires:
  - phase: 12-conex-es-livres-persist-ncia-migrate
    provides: labelOffset scaffold + migrate/serialization
  - phase: 14-intera-o-avan-ada-de-edges
    provides: EditableEdge refatorado (14-02)
provides:
  - resolveLabelPosition + projectPointOntoPath
  - setEdgeLabelOffset no EditorActions
  - Label drag com threshold 4px ao longo do path SVG
affects:
  - autosave JSON (labelOffset top-level via toFlowEdge)

tech-stack:
  added: []
  patterns:
    - "labelOffset em data runtime → top-level no persist (Phase 12)"
    - "projectPointOntoPath client-only (SVGPathElement)"

key-files:
  created:
    - src/lib/flowchart/edge-label-position.ts
    - src/lib/flowchart/edge-label-position.test.ts
  modified:
    - src/components/processes/flowchart/editor/editor-actions-context.tsx
    - src/components/processes/flowchart/editor/canvas.tsx
    - src/components/processes/flowchart/editor/edge-types/editable-edge.tsx

key-decisions:
  - "Scaffold labelOffset reutilizado da Phase 12 — apenas lib + UI adicionados"

requirements-completed: [EDGE-09]

duration: 15min
completed: 2026-06-24
---

# Phase 14 Plan 03: Label Drag Along Path Summary

**Drag de rótulo projetado no path SVG com persistência labelOffset via autosave**

## Performance

- **Duration:** 15 min
- **Tasks:** 2
- **Files modified:** 5 (2 created)

## Accomplishments

- `resolveLabelPosition` testado; migrate/serialization já verdes da Phase 12
- `setEdgeLabelOffset` espelha `setEdgeControlPoints` com recordSnapshot
- UI: cursor grab, threshold 4px, double-click preservado para editar texto

## Task Commits

1. **Task 1: labelOffset lib + tests** - `cfe2a036e` (test), `c3aec9b13` (feat)
2. **Task 2: Label drag UI** - `cc52f5851` (feat), `708755524` (fix eslint set-state-in-effect)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] ESLint react-hooks/set-state-in-effect**
- **Found during:** Task 2
- **Issue:** useEffect limpava draftLabelPos síncronamente
- **Fix:** Limpar draft no pointerup após commit
- **Commit:** `708755524`

## Self-Check: PASSED

- `edge-label-position.ts` — FOUND
- `setEdgeLabelOffset` wired — FOUND
- Commits `cfe2a036e`, `c3aec9b13`, `cc52f5851`, `708755524` — FOUND
