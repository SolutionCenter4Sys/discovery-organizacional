---
phase: 12-conex-es-livres-persist-ncia-migrate
plan: "01"
subsystem: flowchart
tags: [multi-edge, connect, proximity-connect, vitest]

requires:
  - phase: 10-path-editavel-proximity-connect
    provides: proximity connect hook e canvas editor
provides:
  - appendHumanEdge helper puro para política multi-edge
  - onConnect e proximity sem guard de par duplicado
affects:
  - phase-13-handles-inteligentes
  - phase-14-intera-o-avan-ada-de-edges

tech-stack:
  added: []
  patterns:
    - "Helper puro appendHumanEdge — sempre append, ID e-{source}-{target}-{timestamp}"
    - "Guards de duplicata removidos de canvas e use-proximity-connect"

key-files:
  created:
    - src/lib/flowchart/connect-edge.ts
    - src/lib/flowchart/connect-edge.test.ts
  modified:
    - src/components/processes/flowchart/editor/canvas.tsx
    - src/hooks/use-proximity-connect.ts
    - src/hooks/use-proximity-connect.test.ts

key-decisions:
  - "Self-loops permitidos — removido guard sourceId === target.nodeId em proximity"
  - "IDs timestamp por instância — suficiente para editor single-user (T-12-02 accept)"

patterns-established:
  - "Conexões humanas via appendHumanEdge; nunca checar duplicata source+target"

requirements-completed: [CONN-03]

duration: 20min
completed: 2026-06-24
---

# Phase 12 Plan 01: Conexões Livres Summary

**Helper `appendHumanEdge` libera múltiplas edges e self-loops no canvas e proximity connect — guard de par duplicado eliminado (CONN-03).**

## Performance

- **Duration:** ~20 min (closure)
- **Tasks:** 2
- **Files modified:** 5

## Accomplishments

- `appendHumanEdge` cria edges smoothstep com `data.source: human`, handles preservados, ID único por timestamp
- `canvas.tsx` `onConnect` usa `appendHumanEdge` — sem `eds.some` nem `addEdge` inline
- `use-proximity-connect.ts` sem `edgePairExists` nem bloqueio de self-loop
- Testes Vitest: 4 casos `appendHumanEdge` + 2 grep policies em `use-proximity-connect.test.ts`

## Task Commits

1. **Task 1: Helper appendHumanEdge + testes multi-edge** — `94e5f87bd` (test), `39d91291c` (feat)
2. **Task 2: Wire canvas onConnect + remover guards proximity** — `f914ea0d3` (feat)

## Files Created/Modified

- `src/lib/flowchart/connect-edge.ts` — helper puro multi-edge
- `src/lib/flowchart/connect-edge.test.ts` — 4 behaviors CONN-03
- `src/components/processes/flowchart/editor/canvas.tsx` — onConnect via appendHumanEdge
- `src/hooks/use-proximity-connect.ts` — tryConnect sem guards de duplicata
- `src/hooks/use-proximity-connect.test.ts` — describe CONN-03 policy guards removed

## Decisions Made

- Seguiu D-01 do 12-CONTEXT: nunca checar duplicata source+target; sempre append
- Self-loop permitido em connect manual e proximity

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None

## User Setup Required

None

## Next Phase Readiness

- CONN-03 desbloqueado para Phase 13 (handles inteligentes)
- Verificação manual UAT item 7 (2 edges visíveis no canvas) permanece opcional pós-deploy

## Self-Check: PASSED

- `src/lib/flowchart/connect-edge.ts` — FOUND
- `src/lib/flowchart/connect-edge.test.ts` — FOUND
- Commits `94e5f87bd`, `39d91291c`, `f914ea0d3` — FOUND

---
*Phase: 12-conex-es-livres-persist-ncia-migrate*
*Completed: 2026-06-24*
