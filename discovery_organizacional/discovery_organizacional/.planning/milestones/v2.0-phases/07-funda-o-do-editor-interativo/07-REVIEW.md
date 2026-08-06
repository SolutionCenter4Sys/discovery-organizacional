---
phase: 07-funda-o-do-editor-interativo
reviewed: 2026-06-23T20:00:00Z
depth: standard
files_reviewed: 16
files_reviewed_list:
  - src/lib/flowchart/migrate-reactflow-json.ts
  - src/types/flowchart.ts
  - src/lib/db/flowchart-queries.ts
  - src/components/processes/flowchart/editor/canvas.tsx
  - src/hooks/use-flow-draft.ts
  - src/lib/import/normalize/graph-to-reactflow.ts
  - src/lib/flowchart/flow-history.ts
  - src/lib/flowchart/flow-clipboard.ts
  - src/hooks/use-flow-history.ts
  - src/hooks/use-flow-clipboard.ts
  - src/components/processes/flowchart/editor/toolbar.tsx
  - src/lib/flowchart/reactflow-serialization.ts
  - src/components/processes/flowchart/editor/node-types/node-frame.tsx
  - src/app/globals.css
  - src/lib/flowchart/flow-edit-guard.ts
  - src/components/processes/flowchart/editor/edge-types/editable-edge.tsx
findings:
  critical: 1
  warning: 4
  info: 2
  total: 7
status: issues_found
---

# Phase 07: Code Review Report

**Reviewed:** 2026-06-23T20:00:00Z  
**Depth:** standard  
**Files Reviewed:** 16  
**Status:** issues_found

## Summary

Revisão dos quatro planos da fase 07 (schema v2, undo/redo + clipboard, pan/scroll/conexões, guards de edição). A fundação está bem estruturada — módulos puros testáveis, `stripUiEphemeralFields` evita vazamento de `__toolbarOpen` para PG, e a serialização de handles está correta no round-trip.

O achado mais grave é **duplicação de handlers de Delete** no canvas: o listener global e o `deleteKeyCode` nativo do React Flow empilham dois snapshots por exclusão, tornando o **primeiro undo após Delete um no-op** (HIST-02). Há também bypass parcial do guard EDIT-02 e lacunas de cobertura no histórico e no `isDirty` para mudanças só de handle.

## Critical Issues

### CR-01: Delete duplicado corrompe pilha de undo

**File:** `src/components/processes/flowchart/editor/canvas.tsx:933-943, 1111, 1140`  
**Issue:** Existem dois caminhos para exclusão via teclado:

1. Listener `window` em `keydown` chama `deleteSelection()` → `recordSnapshot(true)` + remove seleção.
2. React Flow com `deleteKeyCode={["Delete", "Backspace"]}` e `onBeforeDelete={handleBeforeDelete}` → segundo `recordSnapshot(true)` + delete nativo.

Numa exclusão típica a pilha fica `[pré-delete, pós-delete]` onde ambos os estados pós-delete são equivalentes. O **primeiro Ctrl+Z restaura o estado já deletado** (no-op visível); só o segundo undo recupera os nós. Viola HIST-02 e confunde o usuário.

**Fix:** Remover o listener global (linhas 933–943) e confiar exclusivamente em `deleteKeyCode` + `onBeforeDelete` + botão toolbar `onDeleteSelection`. Se o listener existia antes da fase 07, a adição de `onBeforeDelete` no plano 02 tornou a duplicação regressiva.

```typescript
// Remover este useEffect inteiro — RF já trata Delete/Backspace:
useEffect(() => {
  function onKey(e: KeyboardEvent) {
    const target = e.target as HTMLElement | null;
    if (target?.tagName === "INPUT" || target?.tagName === "TEXTAREA") return;
    if (e.key === "Delete" || e.key === "Backspace") {
      deleteSelection();
    }
  }
  window.addEventListener("keydown", onKey);
  return () => window.removeEventListener("keydown", onKey);
}, [deleteSelection]);
```

## Warnings

### WR-01: Guard EDIT-02 bypassado fora do duplo-clique

**File:** `src/components/processes/flowchart/editor/node-types/node-frame.tsx:182, 340, 443-446`  
**Issue:** `canEditNodeLabel` só protege `onDoubleClick`. O botão lápis da `NodeToolbar` (linha 340) e o evento `START_EDITING_EVENT` do menu de contexto (linha 182) chamam `setEditing(true)` sem verificar `selectedNodeCount === 1`. Em multi-seleção o usuário ainda consegue editar label inline, contrariando EDIT-02.

**Fix:** Extrair helper e reutilizar em todos os entry points:

```typescript
function tryStartEditing() {
  if (canEditNodeLabel(selectedNodeCount, selected)) {
    setEditing(true);
  }
}
// onDoubleClick, toolbar pencil, START_EDITING_EVENT → tryStartEditing()
```

### WR-02: Ctrl+Z no input de label dispara undo do canvas

**File:** `src/hooks/use-flow-history.ts:109-118`  
**Issue:** `useKeyPress` do `@xyflow/react` usa `actInsideInputWithModifier: true` por default. Com Ctrl+Z pressionado **dentro do `<input>` de edição de label**, o hook não bloqueia e o undo do grafo executa em vez do undo de texto do browser.

**Fix:** Passar opção para ignorar inputs editáveis, espelhando `isEditableTarget` de `use-flow-clipboard.ts`:

```typescript
const undoPressed = useKeyPress(["Meta+z", "Control+z"], {
  actInsideInputWithModifier: false,
});
const redoPressed = useKeyPress(["Control+y", "Meta+Shift+z"], {
  actInsideInputWithModifier: false,
});
```

Ou checar `document.activeElement` antes de chamar `undo()`/`redo()`.

### WR-03: Mudanças só de handle não marcam rascunho dirty

**File:** `src/components/processes/flowchart/editor/canvas.tsx:368-375` (integração) · `src/lib/flowchart/semantic-diff.ts:51-59` (comparação)  
**Issue:** Fase 07 persiste `sourceHandle`/`targetHandle` via `toFlowEdge`, mas `hasSemanticDiff` / `normalizeFlowJsonForCompare` não incluem esses campos na comparação de edges. Reconectar apenas handles (mesmo par source/target) não altera `isDirty` → usuário não consegue publicar nem vê indicador de alterações (CONN-01).

**Fix:** Incluir handles na assinatura de edge em `semantic-diff.ts`:

```typescript
function edgeSemanticSignature(edge: ReactFlowEdge): string {
  return JSON.stringify({
    source: edge.source,
    target: edge.target,
    label: normalizeEdgeLabel(edge.label),
    sourceHandle: edge.sourceHandle ?? null,
    targetHandle: edge.targetHandle ?? null,
    kind: edge.data.kind,
  });
}
```

### WR-04: Ações do EditorActionsContext não registram snapshot

**File:** `src/components/processes/flowchart/editor/canvas.tsx:609-748`  
**Issue:** `removeNode`, `duplicateNode`, `changeNodeType`, `removeEdge`, `changeEdgeType`, `toggleEdgeKind`, `setEdgeLabel`, `setEdgeMarker` e `autoLayout` mutam o grafo **sem** `recordSnapshot`. Undo/redo só cobre fluxos que passam pelos handlers instrumentados (connect, drop, drag, delete). Toolbar/context menu de nó e edge ficam fora do histórico.

**Fix:** Chamar `recordSnapshot(true)` no início de cada mutação exposta via `EditorActionsProvider`, ou centralizar num wrapper `withHistory(action)`.

## Info

### IN-01: Import fora do topo do módulo

**File:** `src/components/processes/flowchart/editor/canvas.tsx:166`  
**Issue:** `import { scheduleFitViewOnLoad } from "./fit-view-on-load"` aparece após `export function EditorCanvas`, violando convenção do projeto (`no-inline-imports`) e regra ESLint `import/first`.

**Fix:** Mover o import para o bloco de imports no topo do arquivo (linhas 1–90).

### IN-02: Migrador aceita nós com `id` vazio

**File:** `src/lib/flowchart/migrate-reactflow-json.ts:89-90`  
**Issue:** `asString(n.id)` retorna `""` quando `id` ausente. Múltiplos nós malformados podem colapsar no mesmo id vazio, quebrando o grafo no React Flow.

**Fix:** Gerar id fallback no migrador: `id: asString(n.id) || \`migrated-${index}-${crypto.randomUUID()}\``.

---

_Reviewed: 2026-06-23T20:00:00Z_  
_Reviewer: Claude (gsd-code-reviewer)_  
_Depth: standard_
