---
phase: 08-visual-alinhamento-profissional
reviewed: 2025-06-23T12:00:00Z
depth: deep
files_reviewed: 11
files_reviewed_list:
  - src/lib/flowchart/helper-lines.ts
  - src/lib/flowchart/helper-lines.test.ts
  - src/components/processes/flowchart/editor/helper-lines.tsx
  - src/components/processes/flowchart/editor/canvas.tsx
  - src/lib/flowchart/marker-utils.ts
  - src/lib/flowchart/edge-path.ts
  - src/lib/flowchart/migrate-reactflow-json.ts
  - src/components/processes/flowchart/editor/edge-types/editable-edge.tsx
  - src/components/processes/flowchart/editor/node-types/node-frame.tsx
  - src/app/globals.css
  - src/components/processes/flowchart/editor/toolbar.tsx
findings:
  critical: 1
  warning: 5
  info: 2
  total: 8
status: issues_found
---

# Phase 8: Code Review Report

**Reviewed:** 2025-06-23T12:00:00Z  
**Depth:** deep  
**Files Reviewed:** 11  
**Status:** issues_found

## Summary

Revisão adversarial da Fase 8 (helper lines INTR-01, blueprint tokens, edge marker picker, WYSIWYG node label, edge path `step`). A lib pura `helper-lines.ts` e os testes Vitest INTR-01 estão corretos para o threshold ±4px. O overlay SVG e a integração no canvas seguem o padrão React Flow.

**Problema principal:** a escolha “sem seta” no picker de marker não sobrevive ao ciclo de serialização (`toFlowEdge` → `migrateReactFlowJson`), gerando divergência entre canvas e JSON persistido (rascunho/autosave). Há também inconsistência de tamanho default de marker (16 vs 18), WYSIWYG quebrado no `NodeFrame` durante edição, e edições de edge sem snapshot de undo.

## Critical Issues

### CR-01: Remover seta (∅) não persiste — migrate re-injeta default no autosave

**File:** `src/lib/flowchart/reactflow-serialization.ts:129-140`, `src/lib/flowchart/migrate-reactflow-json.ts:173-174`, `src/components/processes/flowchart/editor/canvas.tsx:729-747`

**Issue:** Quando o usuário escolhe “Sem seta”, `setEdgeMarker` grava `markerEnd: undefined` no estado React Flow (correto na UI). Porém `toFlowEdge` omite `markerEnd` quando `toEdgeMarkerJson` retorna `undefined`, e `migrateReactFlowJson` → `migrateEdge` **sempre** preenche `DEFAULT_MARKER_END` quando o campo está ausente. O `currentJson` usado por autosave/rascunho passa por `migrateReactFlowJson(stripLanes(raw))`, logo o JSON salvo contém seta mesmo com o canvas sem seta. Após reload ou compartilhamento de rascunho, a seta reaparece — perda de intenção do usuário e inconsistência multi-usuário.

**Fix:**
```typescript
// marker-utils.ts — sentinel explícito
export function toEdgeMarkerJson(marker: EdgeMarker | undefined | null): EdgeMarkerConfig | undefined | null {
  if (marker === null) return null; // ou { type: "none" }
  if (!marker) return undefined;
  // ...
}

// migrate-reactflow-json.ts — não aplicar default se markerEnd === null
if (e.markerEnd === null) {
  result.markerEnd = undefined; // ou omitir; tratar null como “sem seta” intencional
} else if (e.markerEnd !== undefined) {
  // parse existente
} else {
  result.markerEnd = { ...DEFAULT_MARKER_END };
}

// toFlowEdge — persistir null quando RF edge.markerEnd === undefined após escolha explícita
// (p.ex. flag data.markerEndExplicit: "none" ou markerEnd: null no JSON v2)
```

Alternativa mínima: em `toFlowEdge`, quando `e.markerEnd === undefined` **e** o edge veio de preset `none`, serializar `markerEnd: null`; ajustar `migrateEdge` e `fromEdgeMarkerJson` para respeitar esse sentinel.

## Warnings

### WR-01: Tamanho default de marker inconsistente (16 vs 18)

**File:** `src/lib/flowchart/marker-utils.ts:11-17`, `src/lib/flowchart/migrate-reactflow-json.ts:34-38`, `src/components/processes/flowchart/editor/canvas.tsx:536`

**Issue:** Novas conexões e `defaultMarkerEnd()` usam 16×16; `migrateReactFlowJson` injeta `DEFAULT_MARKER_END` 18×18 em edges legadas ou após round-trip. Mesmo tipo de seta com tamanhos diferentes conforme origem da edge.

**Fix:** Unificar constante única (ex.: `DEFAULT_MARKER_SIZE = 16`) exportada de `marker-utils.ts` e reutilizada em `migrate-reactflow-json.ts`.

### WR-02: Edições de edge via toolbar não entram no histórico de undo

**File:** `src/components/processes/flowchart/editor/canvas.tsx:662-747`

**Issue:** `changeEdgeType`, `toggleEdgeKind`, `setEdgeLabel` e `setEdgeMarker` (novo na Fase 8) não chamam `recordSnapshot`. O usuário não consegue desfazer alterações de traçado, marker ou exceção pela toolbar de edge — regressão de UX em relação ao padrão Phase 7 (undo em drag/connect/delete).

**Fix:**
```typescript
const setEdgeMarker = useCallback((edgeId, preset, size, colorMode) => {
  recordSnapshot(true);
  setEdges(/* ... */);
}, [setEdges, recordSnapshot]);
```
Aplicar o mesmo padrão aos demais handlers de edge expostos pelo `EditorActionsProvider`.

### WR-03: WYSIWYG quebrado — padding duplicado no input de label

**File:** `src/components/processes/flowchart/editor/node-types/node-frame.tsx:467-486`

**Issue:** O bloco de texto aplica `textBlockStyle` (inclui `padding`) no `<div>` pai **e** espalha o mesmo `textBlockStyle` no `<input>` durante edição. O label editável fica com padding duplo e deslocado em relação ao modo leitura, violando o objetivo WYSIWYG da Fase 8.

**Fix:**
```typescript
{editing ? (
  <input
    ref={inputRef}
    value={draft}
    style={{
      width: "100%",
      outline: "none",
      border: "none",
      background: "transparent",
      cursor: "text",
      fontWeight: 500,
      color: "rgb(var(--c-text))",
      fontSize: "inherit",
      lineHeight: "inherit",
      textAlign: meta.align,
      padding: 0,
    }}
    // ...
  />
) : (
  <div>{nodeData.label}</div>
)}
```

### WR-04: Fallback de dimensões do snap diverge do swimlane / nós reais

**File:** `src/lib/flowchart/helper-lines.ts:41-42`, `src/lib/flowchart/swimlane-layout.ts:38-39`

**Issue:** `getNodeBounds` usa 140×52 quando `width`/`height`/`measured` estão ausentes; swimlane e `NodeFrame` usam 180×64 (action) ou dimensões por forma. Nós ainda não medidos pelo React Flow alinham com offset errado (centro/borda calculados incorretamente).

**Fix:** Extrair mapa de fallback compartilhado por `FlowNodeType` (ou propagar `measured` com prioridade antes do snap, adiando snap até `node.measured` existir).

### WR-05: Detecção de cor “neutro” frágil no marker picker

**File:** `src/components/processes/flowchart/editor/edge-types/editable-edge.tsx:141-145`, `src/components/processes/flowchart/editor/canvas.tsx:740-742`

**Issue:** `markerColorMode()` só reconhece neutral quando `color === "#8b95a8"` literal. Markers carregados com `var(--flow-edge-marker)` ou cor equivalente não são classificados como neutro — select “Herda linha / Neutro” mostra estado incorreto.

**Fix:** Comparar com token CSS ou normalizar em `setEdgeMarker`/`fromEdgeMarkerJson` para sempre usar a mesma representação (`var(--flow-edge-marker)` vs hex).

## Info

### IN-01: Import mid-file em `canvas.tsx`

**File:** `src/components/processes/flowchart/editor/canvas.tsx:166`

**Issue:** `import { scheduleFitViewOnLoad }` aparece após a definição de `EditorCanvas`, violando a regra do projeto de imports no topo do módulo.

**Fix:** Mover o import para o bloco de imports no início do arquivo.

### IN-02: `handlePaste` muta `input.value` em input controlado

**File:** `src/components/processes/flowchart/editor/node-types/node-frame.tsx:236-246`

**Issue:** Após `setDraft(next)`, também define `input.value = next` manualmente. Redundante em componente controlado; risco de dessincronia em edge cases de composição IME.

**Fix:** Remover `input.value = next`; confiar apenas em `setDraft`.

---

_Reviewed: 2025-06-23T12:00:00Z_  
_Reviewer: Claude (gsd-code-reviewer)_  
_Depth: deep_
