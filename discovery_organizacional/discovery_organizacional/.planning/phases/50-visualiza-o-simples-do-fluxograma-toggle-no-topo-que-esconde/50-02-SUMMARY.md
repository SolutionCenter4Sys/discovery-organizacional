---
phase: 50-visualiza-o-simples-do-fluxograma-toggle-no-topo-que-esconde
plan: 02
subsystem: flowchart-ui
tags: [simple-view, operational-metrics-bar, canvas, pill-toggle, docs]

requires:
  - phase: 50-01
    provides: shouldAnimateTransfer simpleView + getOperationalBadgeVisibility
provides:
  - Pill toggles Visualização simples + Animações on OperationalMetricsBar
  - Session simpleView wired via displayNodes/displayEdges ephemeral flags
  - flowchart-ui.md documentation for simple view mode
affects:
  - editor UX for operational chrome density

tech-stack:
  added: []
  patterns:
    - "Pill role=switch toggles (not native checkbox) for view preferences"
    - "displayNodes/displayEdges inject __* flags; persist via stripUiEphemeralFields"

key-files:
  created: []
  modified:
    - src/components/processes/flowchart/editor/operational-metrics-bar.tsx
    - src/components/processes/flowchart/editor/canvas.tsx
    - src/components/processes/flowchart/editor/node-types/node-frame.tsx
    - src/components/processes/flowchart/editor/edge-types/editable-edge.tsx
    - .cursor/docs/components/flowchart-ui.md

key-decisions:
  - "Keep both toggles; animationsDisabled when simple ON without mutating showTransferAnimationsGlobal"
  - "Effective anim = !simpleView && showTransferAnimationsGlobal injected as __globalTransferAnimations"

patterns-established:
  - "ViewToggleButton shared pill pattern for session view controls"

requirements-completed: [VIEW-01, VIEW-02, VIEW-03, VIEW-04]

duration: 8min
completed: 2026-07-10
---

# Phase 50 Plan 02: UI Pills + Canvas Wiring Summary

**Pill toggles on OperationalMetricsBar with session simpleView injected into displayNodes/displayEdges (ephemeral __ flags)**

## Performance

- **Duration:** ~8 min
- **Started:** 2026-07-10T17:42:30Z
- **Completed:** 2026-07-10T17:45:30Z
- **Tasks:** 3
- **Files modified:** 5

## Accomplishments
- Replaced native checkbox with two a11y pill switches (Eye/EyeOff + Sparkles)
- Wired `simpleView` session state through canvas → badges + edges
- Documented mode in `.cursor/docs/components/flowchart-ui.md`

## Task Commits

1. **Task 1:** `b6de52c98` — feat(50-02): pill toggles for simple view and animations
2. **Task 2:** `765ef44df` — feat(50-02): wire simpleView through canvas nodes and edges
3. **Task 3:** `1593e6f13` — docs(50-02): document visualizacao simples mode

## Files Created/Modified
- `operational-metrics-bar.tsx` — ViewToggleButton + simpleView/animationsDisabled props
- `canvas.tsx` — useState simpleView, displayNodes, effective anim injection
- `node-frame.tsx` — pass `__simpleView` to NodeOperationalBadges
- `editable-edge.tsx` — pass simpleView into shouldAnimateTransfer
- `flowchart-ui.md` — seção Visualização simples

## Decisions Made
- Animations preference preserved while disabled (UI-SPEC §7.4)
- Defense in depth: AND at injection + simpleView arg in shouldAnimateTransfer

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
None

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Phase 50 implementation complete; ready for VERIFICATION.md / human visual check of pills in editor

## Self-Check: PASSED
- FOUND: operational-metrics-bar.tsx, canvas.tsx, node-frame.tsx, editable-edge.tsx, flowchart-ui.md
- FOUND commits: b6de52c98, 765ef44df, 1593e6f13
- Grep: role=switch present; no type=checkbox; simpleView/displayNodes/__simpleView present; doc section present

---
*Phase: 50-visualiza-o-simples-do-fluxograma-toggle-no-topo-que-esconde*
*Completed: 2026-07-10*
