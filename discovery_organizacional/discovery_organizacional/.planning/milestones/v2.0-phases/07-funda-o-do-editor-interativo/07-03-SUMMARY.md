---
phase: 07-funda-o-do-editor-interativo
plan: "03"
subsystem: ui
tags: [reactflow, pan, scroll, handles, serialization, ConnectionMode]

requires:
  - phase: 07-01
    provides: ReactFlowJson v2 com sourceHandle/targetHandle tipados
  - phase: 07-02
    provides: recordSnapshot em onConnect
provides:
  - Pan RMB + middle-button via panOnDrag={[1,2]}
  - Scroll wheel rola página (zoomOnScroll false)
  - 8 handles estáveis por nó (top/right/bottom/left × t/s)
  - ConnectionMode.Loose + round-trip handles em reactflow-serialization
affects:
  - 08-visual-alinhamento-profissional
  - 09-edges-reconect-veis-round-trip-import

tech-stack:
  added: []
  patterns:
    - "Serialização extraída para reactflow-serialization.ts com RfNodeLike/RfEdgeLike"
    - "Supressão context menu RMB via rmbDragRef threshold 5px"

key-files:
  created:
    - src/lib/flowchart/reactflow-serialization.ts
    - src/lib/flowchart/reactflow-serialization.test.ts
  modified:
    - src/components/processes/flowchart/editor/canvas.tsx
    - src/components/processes/flowchart/editor/node-types/node-frame.tsx
    - src/app/globals.css

key-decisions:
  - "panOnScroll false + preventScrolling false — scroll wheel não capturado pelo canvas"
  - "Handles com IDs estáveis top-t/top-s … left-s para persistência CONN-01"
  - "RfNodeLike/RfEdgeLike evitam import runtime de @xyflow/react em testes Vitest node"

requirements-completed: [INTR-02, INTR-03, INTR-04, CONN-01]

duration: 28min
completed: 2026-06-23
---

# Phase 07 Plan 03: Pan RMB, scroll e conexões livres Summary

**Canvas whiteboard com pan RMB/middle, scroll de página sem zoom wheel, 8 handles e serialização de sourceHandle/targetHandle**

## Performance

- **Duration:** ~28 min
- **Started:** 2026-06-23T19:30:00Z
- **Completed:** 2026-06-23T19:58:00Z
- **Tasks:** 3
- **Files modified:** 5

## Accomplishments

- ReactFlow reconfigurado: `panOnDrag={[1,2]}`, `zoomOnScroll={false}`, `preventScrolling={false}`, `connectOnClick={false}`
- Drag RMB suprime menu de contexto (threshold 5px); cursor grabbing via `.is-panning` / `.is-middle-panning`
- Comentário pt-BR documentando limitação upstream #4324 (pan RMB sobre nó draggable)
- `reactflow-serialization.ts` extraído do canvas com round-trip `sourceHandle`/`targetHandle`
- `node-frame.tsx`: 8 handles (`top-t` … `left-s`); canvas com `ConnectionMode.Loose` e `onConnect` persistindo handles

## Task Commits

As três tareas foram entregues num único commit feat (canvas compartilhado entre tarefas); correção de testes em commit separado:

1. **Task 1: Pan RMB, scroll página e cursor grab** — incluído em `014560b50` (feat)
2. **Task 2: Serialização sourceHandle/targetHandle** — incluído em `014560b50` (feat)
3. **Task 3: Handles 4 lados + ConnectionMode.Loose** — incluído em `014560b50` (feat)
4. **Fix: vitest node + testes handles** — `f1e09bf58` (fix)

**Plan metadata:** pendente neste commit (docs)

## Files Created/Modified

- `src/lib/flowchart/reactflow-serialization.ts` — toRfNodes/toRfEdges/toFlowNode/toFlowEdge + stripUiEphemeralFields
- `src/lib/flowchart/reactflow-serialization.test.ts` — round-trip handles, ephemeral strip, markerEnd
- `src/components/processes/flowchart/editor/canvas.tsx` — props RF, RMB pan, import serialização, onConnect handles
- `src/components/processes/flowchart/editor/node-types/node-frame.tsx` — 8 handles bidirecionais
- `src/app/globals.css` — `.is-panning` com cursor grabbing

## Decisions Made

- `panOnScroll={false}` explícito (antes omitido com default true) para INTR-04
- Handles duplicados por lado (target `-t`, source `-s`) alinhados ao Pattern 5 do RESEARCH
- Tipos locais `RfNodeLike`/`RfEdgeLike` em vez de import runtime `@xyflow/react` na serialização

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Vitest node não resolvia @xyflow/react no path Windows**
- **Found during:** Task 2 (verificação pós-commit)
- **Issue:** `import type { Edge, Node } from "@xyflow/react"` fazia Vitest resolver path decodificado (`Área - Automação`) inexistente vs worktree `%C3%81rea…`
- **Fix:** Tipos locais `RfNodeLike`/`RfEdgeLike`; `vi.mock` de `MarkerType` no teste; restaurados 3 testes de handles/ephemeral
- **Files modified:** `reactflow-serialization.ts`, `reactflow-serialization.test.ts`
- **Committed in:** `f1e09bf58`

**2. [Nota de processo] Commits não atômicos por tarefa**
- Tasks 1–3 compartilham `canvas.tsx`; entregues em commit único `014560b50` antes desta execução (07-04 já empilhado acima)

---

**Total deviations:** 1 auto-fix + 1 nota de processo
**Impact on plan:** Fix essencial para `npm test -- reactflow-serialization` verde em Windows.

## Issues Encountered

- Suite completa `npm test` tem falhas pré-existentes fora do escopo (`helper-lines.test.ts`, spikes PDF, `scripts/migrate.test.ts`)
- `npm test -- reactflow-serialization.test.ts` — 4/4 verde após `f1e09bf58`

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- INTR-02/03/04 e CONN-01 prontos para QA manual (checklist 07-VALIDATION.md)
- Phase 08 pode assumir canvas com pan/scroll corretos e handles persistidos no JSON

## Self-Check: PASSED

- FOUND: src/lib/flowchart/reactflow-serialization.ts
- FOUND: src/lib/flowchart/reactflow-serialization.test.ts
- FOUND: commit 014560b50
- FOUND: commit f1e09bf58

---
*Phase: 07-funda-o-do-editor-interativo*
*Completed: 2026-06-23*
