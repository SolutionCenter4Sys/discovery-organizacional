---
phase: 07-funda-o-do-editor-interativo
plan: "04"
subsystem: ui
tags: [reactflow, edit-guard, edge-toolbar, EDIT-02, EDGE-07]

requires:
  - phase: 07-03
    provides: reactflow-serialization com stripUiEphemeralFields
provides:
  - canEditNodeLabel guard testado (single-select only)
  - Label inline bloqueado em multi-select
  - Edge toolbar só via duplo-clique (sem hover nem seleção)
  - Campos __* omitidos do autosave
affects:
  - 08-visual-alinhamento-profissional

tech-stack:
  added: []
  patterns:
    - "useStore no node-frame para selectedNodeCount excluindo lanes"
    - "displayEdges memo injeta __toolbarOpen sem mutar edges state"

key-files:
  created:
    - src/lib/flowchart/flow-edit-guard.ts
    - src/lib/flowchart/flow-edit-guard.test.ts
  modified:
    - src/components/processes/flowchart/editor/node-types/node-frame.tsx
    - src/components/processes/flowchart/editor/edge-types/editable-edge.tsx
    - src/components/processes/flowchart/editor/canvas.tsx
    - src/lib/flowchart/reactflow-serialization.ts
    - src/lib/flowchart/reactflow-serialization.test.ts

key-decisions:
  - "useStore local no node-frame — evita re-render global via data injection"
  - "displayEdges useMemo — __toolbarOpen só na renderização, autosave limpo sem setEdges"
  - "showToolbar = __toolbarOpen && !editing — selected e hover removidos"

requirements-completed: [EDIT-02, EDGE-07]

duration: 18min
completed: 2026-06-23
---

# Phase 07 Plan 04: Guards de edição e edge toolbar Summary

**Edição inline de label restrita a seleção única; toolbar de edge exclusivamente em duplo-clique; campos UI efêmeros não vazam para PG**

## Performance

- **Duration:** ~18 min
- **Started:** 2026-06-23T19:30:00Z
- **Completed:** 2026-06-23T19:48:00Z
- **Tasks:** 3
- **Files modified:** 7

## Accomplishments

- `canEditNodeLabel` puro com 4 testes Vitest (EDIT-02)
- `node-frame` usa guard no `onDoubleClick` + `useStore` para contagem excluindo lanes
- `canvas` com `edgeToolbarId`, `onEdgeDoubleClick` e clear no pane/clique em nó
- `editable-edge` lê `__toolbarOpen`; hover e `selected` removidos da toolbar
- `stripUiEphemeralFields` em `toFlowNode`/`toFlowEdge` com teste de `__toolbarOpen`

## Task Commits

1. **Task 1: Guard canEditNodeLabel + testes** — `d60c3489e` (feat)
2. **Task 2: Integrar guard no node-frame** — wiring em `014560b50` (feat 07-03, overlap de arquivo)
3. **Task 3: Edge toolbar só duplo-clique** — `99010c510` (feat) — completa EDGE-07 após commit parcial `d60c3489e`

**Plan metadata:** pendente neste commit (docs)

## Files Created/Modified

- `src/lib/flowchart/flow-edit-guard.ts` — guard puro EDIT-02
- `src/lib/flowchart/flow-edit-guard.test.ts` — 4 behaviors
- `src/components/processes/flowchart/editor/node-types/node-frame.tsx` — onDoubleClick guardado
- `src/components/processes/flowchart/editor/canvas.tsx` — edgeToolbarId + displayEdges
- `src/components/processes/flowchart/editor/edge-types/editable-edge.tsx` — toolbar via __toolbarOpen
- `src/lib/flowchart/reactflow-serialization.ts` — stripUiEphemeralFields
- `src/lib/flowchart/reactflow-serialization.test.ts` — teste omit __toolbarOpen

## Decisions Made

- `useStore` no node-frame em vez de injetar `__selectedNodeCount` em todos os nós
- `displayEdges` useMemo em vez de `setEdges` effect — evita poluir state e autosave
- Remoção de hover no commit `d60c3489e`; lógica `selected` substituída por `__toolbarOpen` em `99010c510`

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Commit d60c3489e deixou toolbar atrelada a `selected`**
- **Found during:** Task 3 (verificação pós-commit parcial)
- **Issue:** Removido hover mas `showToolbar = Boolean(selected)` — violava EDGE-07
- **Fix:** `edgeToolbarId` + `onEdgeDoubleClick` no canvas; `displayEdges` injeta `__toolbarOpen`; editable-edge usa `toolbarOpen && !editing`
- **Files modified:** canvas.tsx, editable-edge.tsx
- **Committed in:** `99010c510`

**2. [Nota de processo] Task 2 wiring antecipado no commit 07-03**
- `canEditNodeLabel` no node-frame entrou em `014560b50` por overlap com handles; funcionalidade EDIT-02 intacta

---

**Total deviations:** 1 auto-fix + 1 nota de processo
**Impact on plan:** Fix essencial para EDGE-07; sem scope creep.

## Issues Encountered

- Suite completa `npm test` tem falhas pré-existentes fora do escopo (helper-lines, spikes PDF, migrate)
- `npm test -- flow-edit-guard` e `reactflow-serialization` — 8/8 verde

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- EDIT-02 e EDGE-07 prontos para QA manual (07-VALIDATION.md)
- Phase 08 pode assumir guards de edição e toolbar edge estáveis

## Self-Check: PASSED

- FOUND: src/lib/flowchart/flow-edit-guard.ts
- FOUND: src/lib/flowchart/flow-edit-guard.test.ts
- FOUND: commit d60c3489e
- FOUND: commit 99010c510
- FOUND: onEdgeDoubleClick em canvas.tsx
- FOUND: __toolbarOpen em editable-edge.tsx (sem hovered/selected na toolbar)

---
*Phase: 07-funda-o-do-editor-interativo*
*Completed: 2026-06-23*
