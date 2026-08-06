---
phase: 07-funda-o-do-editor-interativo
plan: "02"
subsystem: ui
tags: [reactflow, undo-redo, clipboard, vitest, hooks, history]

requires:
  - phase: 07-01
    provides: ReactFlowJson v2 e migrateReactFlowJson nos boundaries de leitura
provides:
  - Pilhas snapshot push/undo/redo puras (max 50)
  - remapPastedSelection com IDs novos e edges internas
  - Hooks useFlowHistory e useFlowClipboard integrados ao canvas
  - Botões Desfazer/Refazer na toolbar + atalhos Ctrl+Z/Y
affects:
  - 08-visual-alinhamento-profissional
  - 11-subflows-e-richtext

tech-stack:
  added: []
  patterns:
    - "Histórico efêmero in-memory — past/future stacks sem persistência PG"
    - "Clipboard in-memory via useRef — sem navigator.clipboard do grafo"
    - "recordSnapshot imediato em eventos discretos; isApplyingHistoryRef evita loop"

key-files:
  created:
    - src/lib/flowchart/flow-history.ts
    - src/lib/flowchart/flow-history.test.ts
    - src/lib/flowchart/flow-clipboard.ts
    - src/lib/flowchart/flow-clipboard.test.ts
    - src/hooks/use-flow-history.ts
    - src/hooks/use-flow-clipboard.ts
  modified:
    - src/components/processes/flowchart/editor/canvas.tsx
    - src/components/processes/flowchart/editor/toolbar.tsx

key-decisions:
  - "Snapshot no início do drag (onNodeDragStart) para undo de posição funcionar"
  - "onBeforeDelete do React Flow captura deletes via teclado nativo do RF"
  - "Toolbar wired diretamente no canvas — index.tsx não precisou de props extras"

patterns-established:
  - "pushSnapshot cap 50 + debounce 300ms no hook; eventos discretos usam recordSnapshot(true)"
  - "Paste merge seleciona nós colados; offset +40 via remapPastedSelection"

requirements-completed: [HIST-01, HIST-02]

duration: 18min
completed: 2026-06-23
---

# Phase 07 Plan 02: Histórico undo/redo e clipboard copy/paste Summary

**Hooks OSS snapshot-based com pilhas puras testadas, atalhos Ctrl+Z/Y/C/V e botões Desfazer/Refazer na toolbar do editor**

## Performance

- **Duration:** ~18 min
- **Started:** 2026-06-23T19:13:00Z
- **Completed:** 2026-06-23T19:31:00Z
- **Tasks:** 3
- **Files modified:** 8

## Accomplishments

- `flow-history.ts` e `flow-clipboard.ts` puros com 8 testes Vitest (cap 50, undo/redo roundtrip, IDs remapeados, edges internas)
- `useFlowHistory` com `useKeyPress`, debounce 300ms e `isApplyingHistoryRef`
- `useFlowClipboard` com listeners window copy/paste guardados por `isActiveRef` do wrapper canvas
- Canvas integrado: undo/redo, paste merge, botões toolbar `Undo2`/`Redo2`

## Task Commits

Each task was committed atomically:

1. **Task 1: Módulos puros flow-history e flow-clipboard** - `103bf2c74` (feat)
2. **Task 2: Hooks useFlowHistory e useFlowClipboard** - `0d3c92aa2` (feat)
3. **Task 3: Integração canvas + toolbar** - `4c73ffd9f` (feat) + `610915527` (fix timing)

**Plan metadata:** `237bda8f2` (docs: complete plan)

## Files Created/Modified

- `src/lib/flowchart/flow-history.ts` — pushSnapshot, undo, redo, canUndo, canRedo
- `src/lib/flowchart/flow-clipboard.ts` — remapPastedSelection com factory de IDs
- `src/hooks/use-flow-history.ts` — teclado + debounce + applySnapshot callback
- `src/hooks/use-flow-clipboard.ts` — clipboard in-memory, sem navigator.clipboard
- `src/components/processes/flowchart/editor/canvas.tsx` — wiring hooks, onBeforeDelete, paste merge
- `src/components/processes/flowchart/editor/toolbar.tsx` — botões Desfazer/Refazer

## Decisions Made

- Snapshot registrado em `onNodeDragStart` (não só dragStop) para undo restaurar posição pré-drag
- `onBeforeDelete` cobre deletes via `deleteKeyCode` nativo do React Flow
- `flowchart/index.tsx` omitido — toolbar já composta dentro do canvas

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing Critical] Snapshot em onNodeDragStart para undo de drag**
- **Found during:** Task 3
- **Issue:** `recordSnapshot` só em `onNodeDragStop` captura estado pós-movimento — undo não restauraria posição anterior
- **Fix:** Adicionado `handleNodeDragStart` com `recordSnapshot(true)` antes do arrasto
- **Files modified:** `src/components/processes/flowchart/editor/canvas.tsx`
- **Committed in:** `4c73ffd9f`

**2. [Rule 2 - Missing Critical] onBeforeDelete para histórico em delete via teclado RF**
- **Found during:** Task 3
- **Issue:** Deletes via `deleteKeyCode` do React Flow não passavam por `deleteSelection` da toolbar
- **Fix:** Handler `handleBeforeDelete` registra snapshot antes da exclusão nativa
- **Files modified:** `src/components/processes/flowchart/editor/canvas.tsx`
- **Committed in:** `4c73ffd9f`

**2. [Rule 1 - Bug] Timing de recordSnapshot corrigido pós-commit Task 3**
- **Found during:** Self-check pós-execução
- **Issue:** `recordSnapshot` em dragStop (flow mode) e após setNodes no drop capturava estado errado; `handleNodeDragStart` referenciava `closeContextMenu` antes da declaração
- **Fix:** Snapshot no dragStart; drop e swimlane area_id snapshot antes da mutação; handlers reordenados
- **Files modified:** `src/components/processes/flowchart/editor/canvas.tsx`
- **Committed in:** `610915527`

---

**Total deviations:** 3 auto-fixed (2 missing critical, 1 bug)
**Impact on plan:** Necessário para HIST-02 funcionar corretamente em drag e delete por teclado.

## Issues Encountered

- `npm test` completo falha em 5 testes **pré-existentes** fora do escopo:
  - `scripts/migrate.test.ts` (3 falhas)
  - `.planning/spikes/003-pdf-vector-extractor-proto/pdf-vector-extract.test.ts` (2 falhas)
- Todos os testes deste plano passam (`flow-history`, `flow-clipboard`, suite geral exceto os acima)

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- HIST-01/HIST-02 prontos para QA manual no editor
- Phase 08 pode assumir undo/redo e clipboard já wired no canvas
- Undo altera `currentJson` → `useFlowDraft` marca dirty (comportamento desejado)

## Self-Check: PASSED

- FOUND: src/lib/flowchart/flow-history.ts
- FOUND: src/lib/flowchart/flow-clipboard.ts
- FOUND: src/hooks/use-flow-history.ts
- FOUND: src/hooks/use-flow-clipboard.ts
- FOUND: commit 103bf2c74
- FOUND: commit 0d3c92aa2
- FOUND: commit 4c73ffd9f

---
*Phase: 07-funda-o-do-editor-interativo*
*Completed: 2026-06-23*
