---
phase: 14-intera-o-avan-ada-de-edges
plan: "02"
subsystem: ui
tags: [react-flow, edge-toolbar, drag, canvas-state]

requires:
  - phase: 14-intera-o-avan-ada-de-edges
    provides: EDGE-10 hover/selected em EditableEdge
provides:
  - EdgeToolbar draggable com grip handle
  - edgeToolbarOffsets em canvas (sessão)
  - Injeção __toolbarOffset / __setToolbarOffset em displayEdges
affects:
  - editable-edge
  - canvas

tech-stack:
  added: []
  patterns:
    - "Drag delta screen→flow via screenToFlowPosition"
    - "Offsets __* não persistem (stripUiEphemeralFields)"

key-files:
  created:
    - src/components/processes/flowchart/editor/edge-types/edge-toolbar.tsx
  modified:
    - src/components/processes/flowchart/editor/canvas.tsx
    - src/components/processes/flowchart/editor/edge-types/editable-edge.tsx

key-decisions:
  - "Toolbar em EdgeLabelRenderer irmão do label, anchor abaixo do rótulo (+24px)"

requirements-completed: [EDGE-08]

duration: 10min
completed: 2026-06-24
---

# Phase 14 Plan 02: Draggable Edge Toolbar Summary

**Toolbar de personalização de edge extraída e arrastável no canvas com offsets de sessão**

## Performance

- **Duration:** 10 min
- **Tasks:** 2
- **Files modified:** 3

## Accomplishments

- `EdgeToolbar` standalone com mesmas ações da toolbar inline anterior
- Drag handle `edge-toolbar-drag-handle` com nodrag/nopan
- `edgeToolbarOffsets` keyed por edgeId; duplo-clique único gatilho (EDGE-07)

## Task Commits

1. **Task 1: EdgeToolbar draggable** - `ee444108d` (feat)
2. **Task 2: Canvas offsets + wire** - `8a8edc358` (feat)

## Deviations from Plan

None - plan executed exactly as written.

## Self-Check: PASSED

- `edge-toolbar.tsx` — FOUND
- `edgeToolbarOffsets` in canvas — FOUND
- Commits `ee444108d`, `8a8edc358` — FOUND
