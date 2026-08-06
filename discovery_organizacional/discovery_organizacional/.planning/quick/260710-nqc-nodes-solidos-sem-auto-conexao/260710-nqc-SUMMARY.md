---
phase: 260710-nqc
plan: 01
subsystem: flowchart-ui
tags: [css-tokens, react-flow, proximity-connect, opaque-fills]

requires: []
provides:
  - Opaque --flow-node-* fills for process cards
  - Proximity auto-edge disabled on editor canvas
affects: [flowchart-editor, visual-UAT]

tech-stack:
  added: []
  patterns:
    - "Solid hex fills = border hue blended onto --flow-canvas-bg"
    - "Proximity hook kept; enabled:false + no preview/onConnectEnd"

key-files:
  created: []
  modified:
    - src/lib/flowchart/flow-node-tokens.test.ts
    - src/app/globals.css
    - src/components/processes/flowchart/editor/canvas.tsx

key-decisions:
  - "Opaque fills via #RRGGBB tint (border×canvas), not neon border color"
  - "Proximity disabled with enabled:false; hook/lib files retained"
  - "Lane fill left translucent; --flow-subflow-bg mirrors subprocess solid"

patterns-established:
  - "flow-node-tokens.test asserts isOpaqueFill for start/end + semantic types"

requirements-completed: [QUICK-260710-nqc]

duration: 8min
completed: 2026-07-10
---

# Phase 260710-nqc Plan 01: Nodes sólidos sem auto-conexão Summary

**Cards do editor com fills hex opacos (tint sobre canvas escuro) e auto-edge por proximidade desligada; handles e helper-line snap preservados.**

## Performance

- **Duration:** ~8 min
- **Started:** 2026-07-10T20:14:47Z
- **Completed:** 2026-07-10T20:20:00Z
- **Tasks:** 2/3 autonomous complete (Task 3 = human UAT pending)
- **Files modified:** 3

## Accomplishments

- Fills `--flow-node-{start,end,action,decision,subprocess,system,data,exception}` passaram de `rgba(..., 0.14–0.16)` para hex opacos; borders intactas; `--flow-subflow-bg` = subprocess solid; lane permanece translúcida
- Teste de tokens exige alpha efetivo 1 nos fills de cards
- `useProximityConnect({ enabled: false })`; removidos `ProximityConnectPreview` e `proximity.onConnectEnd`; `onConnect` + helper lines/`getSnapPosition` intactos

## Task Commits

1. **Task 1 (RED): assert fills opacos** - `2434b4e46` (test)
2. **Task 1 (GREEN): fills hex opacos** - `b6feeef74` (feat)
3. **Task 2: desligar proximity auto-connect** - `f64b35e24` (feat)
4. **Task 3: UAT visual** — *pending human approval* (não commitado)

**Plan metadata:** docs commit deferred to orchestrator (`commit_docs` / parent)

## Files Created/Modified

- `src/lib/flowchart/flow-node-tokens.test.ts` — `isOpaqueFill` + assert start/end + semânticos
- `src/app/globals.css` — fills sólidos + `--flow-subflow-bg`
- `src/components/processes/flowchart/editor/canvas.tsx` — proximity off, preview/onConnectEnd removidos

## Decisions Made

- Tint sólido = mistura aproximada border×`#141824` (mesmo matiz visual do alpha antigo, sem transparência)
- Não deletar `use-proximity-connect.ts` / `proximity-connect.ts` — só desligar no canvas
- `handleConnectEnd` só faz `unpinNode()` (sem path de edge por proximidade ao soltar fio incompleto)

## Deviations from Plan

None - plan executed exactly as written.

## TDD Gate Compliance

- RED: `2434b4e46` — teste de opacidade falhou com rgba alpha &lt; 1
- GREEN: `b6feeef74` — CSS hex; `npm test -- src/lib/flowchart/flow-node-tokens.test.ts` passou

## Known Stubs

None.

## Threat Flags

None — superfície só CSS + wiring client; alinhado ao threat_model do plano (accept).

## Issues Encountered

None.

## User Setup Required

None — Task 3 é UAT visual no editor.

## Next Phase Readiness

Aguardando UAT humano (Task 3): nós opacos, drag sem auto-edge, handles e snap OK. Resume signal: `approved` ou descrever issues.

## Self-Check: PASSED

- [x] `src/app/globals.css` — fills hex presentes
- [x] `src/lib/flowchart/flow-node-tokens.test.ts` — assert opaco presente
- [x] `src/components/processes/flowchart/editor/canvas.tsx` — `enabled: false`, sem ProximityConnectPreview / proximity.onConnectEnd
- [x] Commits: `2434b4e46`, `b6feeef74`, `f64b35e24` em `git log`
- [x] Dirty unrelated `action-property-panel.tsx` não staged
