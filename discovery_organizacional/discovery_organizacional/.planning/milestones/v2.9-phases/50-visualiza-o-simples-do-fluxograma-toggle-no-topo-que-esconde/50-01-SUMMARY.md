---
phase: 50-visualiza-o-simples-do-fluxograma-toggle-no-topo-que-esconde
plan: 01
subsystem: flowchart
tags: [simple-view, edge-frequency, operational-badges, vitest, tdd]

requires:
  - phase: 46-edges-de-transferencia-animadas
    provides: shouldAnimateTransfer + __globalTransferAnimations pattern
provides:
  - shouldAnimateTransfer with optional simpleView (AND lógico)
  - getOperationalBadgeVisibility + NodeOperationalBadges.simpleView prop
affects:
  - 50-02 canvas/UI wiring

tech-stack:
  added: []
  patterns:
    - "simpleView optional flag on pure helpers (session view, not persisted)"
    - "TDD RED/GREEN for view-mode contracts before UI wiring"

key-files:
  created:
    - src/lib/flowchart/edge-frequency.test.ts
    - src/components/processes/flowchart/editor/node-operational-badges.test.ts
  modified:
    - src/lib/flowchart/edge-frequency.ts
    - src/components/processes/flowchart/editor/node-operational-badges.tsx

key-decisions:
  - "simpleView early-return false in shouldAnimateTransfer (AND with globalEnabled)"
  - "getOperationalBadgeVisibility keeps responsible/systems always true; only duration/SLA gated"

patterns-established:
  - "View-mode flags as optional boolean on pure helpers before canvas injection"

requirements-completed: [VIEW-02, VIEW-03, VIEW-04]

duration: 12min
completed: 2026-07-10
---

# Phase 50 Plan 01: Logic + Tests Summary

**shouldAnimateTransfer AND simpleView + getOperationalBadgeVisibility hiding duration/SLA with Vitest coverage**

## Performance

- **Duration:** ~12 min
- **Started:** 2026-07-10T17:30:00Z
- **Completed:** 2026-07-10T17:42:30Z
- **Tasks:** 2
- **Files modified:** 4

## Accomplishments
- Extended `shouldAnimateTransfer` with optional `simpleView` that forces animation OFF
- Exported `getOperationalBadgeVisibility` and wired `NodeOperationalBadges` to hide duration/SLA only
- 13 unit tests green (6 edge-frequency + 7 badges)

## Task Commits

1. **Task 1 RED:** `21bcc1023` — test(50-01): add failing test for shouldAnimateTransfer simpleView
2. **Task 1 GREEN:** `e4d743e68` — feat(50-01): implement shouldAnimateTransfer simpleView flag
3. **Task 2 RED:** `f8dccb33a` — test(50-01): add failing test for operational badge visibility
4. **Task 2 GREEN:** `8a74acc87` — feat(50-01): hide duration/SLA badges in simpleView

## Files Created/Modified
- `src/lib/flowchart/edge-frequency.ts` — `simpleView?: boolean` option
- `src/lib/flowchart/edge-frequency.test.ts` — contract tests
- `src/components/processes/flowchart/editor/node-operational-badges.tsx` — helper + prop
- `src/components/processes/flowchart/editor/node-operational-badges.test.ts` — visibility + resolve tests

## Decisions Made
- Early `simpleView === true → false` after per-edge/node animation flags (preserves those overrides)
- Empty-state of badges considers only effectively visible rows

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
- Concurrent git index.lock from parallel agents — cleared and retried commits

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Pure contracts ready for 50-02 canvas/UI wiring (`__simpleView` injection + pill toggles)

## Self-Check: PASSED
- FOUND: edge-frequency.ts, edge-frequency.test.ts, node-operational-badges.tsx, node-operational-badges.test.ts
- FOUND commits: 21bcc1023, e4d743e68, f8dccb33a, 8a74acc87

---
*Phase: 50-visualiza-o-simples-do-fluxograma-toggle-no-topo-que-esconde*
*Completed: 2026-07-10*
