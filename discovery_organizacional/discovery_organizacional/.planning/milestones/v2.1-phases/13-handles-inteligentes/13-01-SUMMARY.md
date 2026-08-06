---
phase: 13-handles-inteligentes
plan: "01"
subsystem: ui
tags: [react-flow, handles, hover, vitest, css]

requires:
  - phase: 12-conexoes-livres
    provides: ConnectionMode.Loose e multi-edge sem alteração
provides:
  - Máquina de estados handle-visibility (hover/linger/pin)
  - HandleVisibilityProvider + hook por nó
  - CSS hover-only em globals.css
  - onConnectStart/onConnectEnd pin no canvas
affects:
  - 14-edge-hover
  - editor-canvas

tech-stack:
  added: []
  patterns:
    - "Lib pura reduceHandleVisibility + hook com timers"
    - "Registry de nós no contexto para pin sem prop-drilling"

key-files:
  created:
    - src/lib/flowchart/handle-visibility.ts
    - src/lib/flowchart/handle-visibility.test.ts
    - src/hooks/use-node-handle-visibility.ts
    - src/components/processes/flowchart/editor/handle-visibility-context.tsx
  modified:
    - src/components/processes/flowchart/editor/node-types/node-frame.tsx
    - src/components/processes/flowchart/editor/canvas.tsx
    - src/app/globals.css

key-decisions:
  - "Registry de dispatch por nodeId no contexto em vez de prop pinned + useEffect (evita setState-in-effect)"
  - "Handles sempre no DOM; visibilidade via CSS flow-node--handles-visible"

patterns-established:
  - "CONN-04: HIDE_DELAY_MS=175, linger zone inset -12px, pin durante connection drag"

requirements-completed: [CONN-04]

duration: 25min
completed: 2026-06-24
---

# Phase 13 Plan 01: Handle Visibility Summary

**Handles ocultos em repouso com máquina de estados 175ms linger + pin durante drag de conexão via contexto React Flow**

## Performance

- **Duration:** 25 min
- **Started:** 2026-06-24T12:45:00Z
- **Completed:** 2026-06-24T13:10:00Z
- **Tasks:** 2
- **Files modified:** 7

## Accomplishments

- Lib pura `reduceHandleVisibility` com 7 casos Vitest (hover, linger, pin, cancel)
- Hook `useNodeHandleVisibility` + `HandleVisibilityProvider` com registry de nós
- `node-frame` com `flow-node-hover-zone` e handles sempre montados (opacity CSS)
- `canvas` com `onConnectStart`/`onConnectEnd` encadeado ao proximity connect

## Task Commits

1. **Task 1: Lib handle-visibility + testes** - `87649c80b` (test)
2. **Task 2: Hook, contexto, CSS e wire** - `dd65f6390` (feat)

## Files Created/Modified

- `src/lib/flowchart/handle-visibility.ts` - Máquina de estados pura CONN-04
- `src/lib/flowchart/handle-visibility.test.ts` - 7 testes Vitest com fake timers
- `src/hooks/use-node-handle-visibility.ts` - Timers HIDE_DELAY_MS + pointer events
- `src/components/processes/flowchart/editor/handle-visibility-context.tsx` - Provider + registry pin
- `src/components/processes/flowchart/editor/node-types/node-frame.tsx` - Hover zone + CSS class
- `src/components/processes/flowchart/editor/canvas.tsx` - Pin/unpin on connect drag
- `src/app/globals.css` - Opacity handles + reduced-motion

## Decisions Made

- Registry de dispatch por `nodeId` no contexto para pin durante drag — evita `useEffect` com `setState` reativo a prop `pinned` (lint `react-hooks/set-state-in-effect`)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing Critical] Registry pattern para pin de handles**
- **Found during:** Task 2 (hook + contexto)
- **Issue:** Implementação inicial com `pinned` prop + `useEffect` disparava `react-hooks/set-state-in-effect`
- **Fix:** Contexto mantém `Map<nodeId, dispatch>`; `pinNode`/`unpinNode` chamam dispatch direto
- **Files modified:** `handle-visibility-context.tsx`, `use-node-handle-visibility.ts`
- **Verification:** eslint nos arquivos da fase passa
- **Committed in:** `dd65f6390`

---

**Total deviations:** 1 auto-fixed (1 missing critical/lint)
**Impact on plan:** Mesmo comportamento D-01; implementação mais robusta.

## Issues Encountered

None

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- CONN-04 completo; pronto para 13-02 (alinhamento shapes)
- UAT visual hover/linger requer verificação manual no canvas

---
*Phase: 13-handles-inteligentes*
*Completed: 2026-06-24*

## Self-Check: PASSED

- `src/lib/flowchart/handle-visibility.ts` — FOUND
- `src/hooks/use-node-handle-visibility.ts` — FOUND
- Commit `87649c80b` — FOUND
- Commit `dd65f6390` — FOUND
