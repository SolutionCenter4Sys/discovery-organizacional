---
phase: 12-conex-es-livres-persist-ncia-migrate
plan: "02"
subsystem: flowchart
tags: [migrate, serialization, labelOffset, extent, round-trip]

requires:
  - phase: 12-conex-es-livres-persist-ncia-migrate
    provides: plan 12-01 complete (independent wave; schema work parallel-safe)
  - phase: 07-funda-o-do-editor-interativo
    provides: migrateReactFlowJson v1→v2 baseline
provides:
  - labelOffset opcional em ReactFlowEdge com round-trip migrate + serialization
  - extent parent preservado em toRfNodes→toFlowNode
affects:
  - phase-14-intera-o-avan-ada-de-edges

tech-stack:
  added: []
  patterns:
    - "labelOffset top-level espelha controlPoints — promovido de data em migrate/toFlowEdge"
    - "toRfEdges hidrata labelOffset em data para runtime"

key-files:
  created: []
  modified:
    - src/types/flowchart.ts
    - src/lib/flowchart/migrate-reactflow-json.ts
    - src/lib/flowchart/migrate-reactflow-json.test.ts
    - src/lib/flowchart/reactflow-serialization.ts
    - src/lib/flowchart/reactflow-serialization.test.ts

key-decisions:
  - "labelOffset scaffold opcional — validação typeof number em migrate (T-12-03 mitigate)"
  - "Zero migração SQL — normalização apenas em load via migrateReactFlowJson"

patterns-established:
  - "Round-trip SCHM-04: stored→toRfEdges→toFlowEdge→migrate preserva controlPoints, edgePathMode, extent, labelOffset"

requirements-completed: [SCHM-04]

duration: 25min
completed: 2026-06-24
---

# Phase 12 Plan 02: Persistência Migrate Summary

**Round-trip SCHM-04 completo: `labelOffset` scaffold + `extent: parent` sobrevivem migrate e serialization após save/reload — sem migração SQL.**

## Performance

- **Duration:** ~25 min (closure)
- **Tasks:** 2
- **Files modified:** 5

## Accomplishments

- `ReactFlowEdge` e `FlowEdgeData` ganham `labelOffset?: { x, y }`
- `migrateEdge` promove `labelOffset` de top-level ou `data`, com validação typeof number
- `toRfEdges`/`toFlowEdge` round-trip `labelOffset` no mesmo padrão de `controlPoints`
- `toRfNodes→toFlowNode` preserva `extent: "parent"` em nós filho
- 4 novos casos migrate + 4 behaviors serialization; regressão SCHM-01/02 intacta (16 + 11 testes)

## Task Commits

1. **Task 1: labelOffset scaffold + migrateEdge** — `450265968` (feat)
2. **Task 2: Serialization round-trip extent + labelOffset** — `549c92c92` (feat)

## TDD Gate Compliance

Testes e implementação commitados juntos por task (sem commit `test(12-02)` separado). Suite verde confirma behaviors RED/GREEN cobertos.

## Files Created/Modified

- `src/types/flowchart.ts` — `labelOffset?` em ReactFlowEdge e FlowEdgeData
- `src/lib/flowchart/migrate-reactflow-json.ts` — migrateEdge labelOffset
- `src/lib/flowchart/migrate-reactflow-json.test.ts` — 4 casos labelOffset + idempotência
- `src/lib/flowchart/reactflow-serialization.ts` — toRfEdges/toFlowEdge labelOffset
- `src/lib/flowchart/reactflow-serialization.test.ts` — extent round-trip + full cycle

## Decisions Made

- Seguiu D-02 do 12-CONTEXT: espelhamento exato do padrão controlPoints para labelOffset
- migrate idempotente para fixture com controlPoints + edgePathMode + labelOffset + extent parent

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None

## User Setup Required

None

## Next Phase Readiness

- Phase 14 pode consumir `labelOffset` scaffold para labels ao longo do path
- Reload não descarta mais geometria de edges editáveis nem subflow extent

## Self-Check: PASSED

- `src/types/flowchart.ts` labelOffset — FOUND
- Commits `450265968`, `549c92c92` — FOUND

---
*Phase: 12-conex-es-livres-persist-ncia-migrate*
*Completed: 2026-06-24*
