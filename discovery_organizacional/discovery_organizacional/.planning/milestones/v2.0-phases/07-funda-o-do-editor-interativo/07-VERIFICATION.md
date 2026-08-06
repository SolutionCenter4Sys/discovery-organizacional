---
phase: 07-funda-o-do-editor-interativo
verified: 2026-06-23T19:50:00Z
status: human_needed
score: 8/11
overrides_applied: 0
re_verification: false
human_verification:
  - test: "Segurar botão direito e arrastar no pane vazio do canvas"
    expected: "Viewport move; cursor muda para grabbing; menu de contexto NÃO abre durante o drag"
    why_human: "Comportamento de input do browser/React Flow não reproduzível em Vitest node"
  - test: "Passar scroll wheel sobre o canvas do fluxograma"
    expected: "Página rola normalmente; zoom do fluxograma não muda"
    why_human: "zoomOnScroll/preventScrolling são props — efeito visual requer browser"
  - test: "Hover sobre uma edge sem clicar"
    expected: "Toolbar de edge (data-testid edge-toolbar-*) NÃO aparece"
    why_human: "Confirmação UX além da ausência de state hovered no código"
  - test: "Duplo-clique em uma edge"
    expected: "Toolbar de edge abre com controles de tipo/marker"
    why_human: "onEdgeDoubleClick wired no código; abertura visual requer browser"
  - test: "Multi-select 2+ nós + duplo-clique no label"
    expected: "Edição inline NÃO abre (canEditNodeLabel bloqueia)"
    why_human: "Guard unitário verde; interação multi-select requer browser"
  - test: "Pan RMB iniciado sobre um nó draggable"
    expected: "Documentar se pan falha (limitação upstream #4324) ou middle-button funciona"
    why_human: "Limitação documentada em canvas.tsx; comportamento real depende do RF"
---

# Phase 7: Fundação do Editor Interativo — Verification Report

**Phase Goal:** Fundação do editor interativo — schema v2, migração, undo/redo, clipboard, pan/handles, edit guards

**Verified:** 2026-06-23T19:50:00Z  
**Status:** human_needed  
**Re-verification:** No — verificação formal inicial (substitui relatório informal anterior sem frontmatter `gaps`)

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | `ReactFlowJson` aceita `version: 1 \| 2` com campos v2 opcionais (SCHM-01) | ✓ VERIFIED | `src/types/flowchart.ts` — union `1 \| 2`, `sourceHandle`, `markerEnd`, `controlPoints`, `richtextContent`, `parentId` |
| 2 | `migrateReactFlowJson()` normaliza v1→v2 sem lançar exceção (SCHM-02) | ✓ VERIFIED | `migrate-reactflow-json.ts` + 9 testes Vitest (null, `{}`, idempotência, pass-through v2) |
| 3 | Fluxogramas v1 abrem no editor após migração nos entry points (SCHM-02) | ✓ VERIFIED | `migrateReactFlowJson` em `flowchart-queries.ts`, `canvas.tsx`, `use-flow-draft.ts`, `import-miro`, `upload-document/apply`, `start-blank`, `editor/index.tsx`, `graph-to-reactflow.ts`, `swimlane-layout.ts` |
| 4 | Analista desfaz/refaz com Ctrl+Z/Y e botões da toolbar (HIST-02) | ✓ VERIFIED | `use-flow-history.ts` (`useKeyPress` Meta+z/Control+z, Control+y); `toolbar.tsx` Undo2/Redo2; `canvas.tsx` wiring `onUndo`/`onRedo`/`recordSnapshot` |
| 5 | Analista copia/cola com Ctrl+C/V; IDs colados são novos (HIST-01) | ✓ VERIFIED | `flow-clipboard.ts` + 4 testes; `use-flow-clipboard.ts` in-memory; `remapPastedSelection` gera IDs distintos |
| 6 | Edges internas entre nós selecionados são coladas junto (HIST-01) | ✓ VERIFIED | `flow-clipboard.test.ts` — edge copiada quando source e target ∈ seleção |
| 7 | Conexões 4 lados + handles persistem após save (CONN-01) | ✓ VERIFIED | 8 handles em `node-frame.tsx`; `ConnectionMode.Loose` + `onConnect` persiste `sourceHandle`/`targetHandle`; round-trip em `reactflow-serialization.test.ts` |
| 8 | Label edit só com single-select (EDIT-02) | ✓ VERIFIED | `canEditNodeLabel` + 4 testes; `node-frame.tsx` usa `useStore` excluindo lanes; guard em `onDoubleClick` |
| 9 | Edge toolbar só duplo-clique; hover removido (EDGE-07) | ✓ VERIFIED | `editable-edge.tsx` — sem `hovered`/`onMouseEnter`; `showToolbar = toolbarOpen && !editing`; `canvas.tsx` `onEdgeDoubleClick` + `edgeToolbarId`; `stripUiEphemeralFields` omite `__toolbarOpen` |
| 10 | Pan RMB sem menu de contexto durante drag (INTR-02) | ? UNCERTAIN | Código: `panOnDrag={[1,2]}`, `rmbDragRef` threshold 5px, guards em `handleNodeContextMenu`/`handlePaneContextMenu` — runtime não testado |
| 11 | Cursor grab/grabbing visível durante pan (INTR-03) | ? UNCERTAIN | Código: `cursor-grab` no wrapper, `.is-panning`/`.is-middle-panning` em `globals.css` — visual requer browser |
| 12 | Scroll rola página; zoom wheel desabilitado (INTR-04) | ? UNCERTAIN | Código: `zoomOnScroll={false}`, `panOnScroll={false}`, `preventScrolling={false}` — efeito scroll requer browser |

**Score:** 8/11 truths verified (3 UX truths aguardam confirmação humana)

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `src/types/flowchart.ts` | Schema v2 backward-compatible | ✓ VERIFIED | 185+ linhas; union version; campos v2 opcionais |
| `src/lib/flowchart/migrate-reactflow-json.ts` | Migrador puro + export | ✓ VERIFIED | 207 linhas; `CURRENT_REACTFLOW_JSON_VERSION = 2` |
| `src/lib/flowchart/migrate-reactflow-json.test.ts` | Testes idempotência | ✓ VERIFIED | 9 testes, todos verdes |
| `src/lib/flowchart/flow-history.ts` | Pilhas undo/redo | ✓ VERIFIED | Exporta pushSnapshot, undo, redo, canUndo, canRedo |
| `src/lib/flowchart/flow-clipboard.ts` | remapPastedSelection | ✓ VERIFIED | Offset +40; ID factory; edges internas |
| `src/hooks/use-flow-history.ts` | Hook teclado + debounce | ✓ VERIFIED | Wired em canvas; `isApplyingHistoryRef` |
| `src/hooks/use-flow-clipboard.ts` | Hook copy/paste in-memory | ✓ VERIFIED | Sem `navigator.clipboard.write` do grafo |
| `src/components/processes/flowchart/editor/toolbar.tsx` | Botões Desfazer/Refazer | ✓ VERIFIED | Undo2/Redo2 com disabled quando stack vazia |
| `src/lib/flowchart/reactflow-serialization.ts` | Round-trip handles + strip __* | ✓ VERIFIED | 135+ linhas; pass-through handles |
| `src/lib/flowchart/flow-edit-guard.ts` | canEditNodeLabel | ✓ VERIFIED | Função pura + 4 testes |
| `src/components/processes/flowchart/editor/node-types/node-frame.tsx` | 8 handles 4 lados | ✓ VERIFIED | IDs top-t/s, right-t/s, bottom-t/s, left-t/s |
| `src/components/processes/flowchart/editor/canvas.tsx` | Pan, history, clipboard, guards | ✓ VERIFIED | 1200+ linhas; integração completa |
| `src/components/processes/flowchart/editor/edge-types/editable-edge.tsx` | Toolbar controlada | ✓ VERIFIED | Sem hover state |

### Key Link Verification

| From | To | Via | Status | Details |
|------|-----|-----|--------|---------|
| `flowchart-queries.ts` | `migrate-reactflow-json.ts` | `toProcessFlowchart` | ✓ WIRED | `migrateReactFlowJson(row.reactflow_json)` |
| `canvas.tsx` | `migrate-reactflow-json.ts` | mount/load | ✓ WIRED | `migrateReactFlowJson(stripLanes(initial))` |
| `use-flow-history.ts` | `canvas.tsx` | applyWorkingTreeJson / setNodes | ✓ WIRED | `applyHistorySnapshot` restaura nodes/edges |
| `use-flow-clipboard.ts` | `flow-clipboard.ts` | remapPastedSelection | ✓ WIRED | Paste merge via `handleClipboardPaste` |
| `toolbar.tsx` | `use-flow-history.ts` | onUndo/onRedo props | ✓ WIRED | Props passadas de canvas |
| `canvas.tsx` | `@xyflow/react` | panOnDrag, zoomOnScroll | ✓ WIRED | `[1,2]`, false, false |
| `reactflow-serialization.ts` | `flowchart.ts` | toFlowEdge/toRfEdges | ✓ WIRED | sourceHandle/targetHandle pass-through |
| `node-frame.tsx` | `flow-edit-guard.ts` | onDoubleClick | ✓ WIRED | `canEditNodeLabel(selectedNodeCount, selected)` |
| `canvas.tsx` | `editable-edge.tsx` | __toolbarOpen render-only | ✓ WIRED | `displayEdges` useMemo; não persiste no autosave |
| `reactflow-serialization.ts` | autosave | stripUiEphemeralFields | ✓ WIRED | Remove `__*` antes de serializar |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|---------------|--------|-------------------|--------|
| `canvas.tsx` (load) | `initialJson` | DB via `flowchart-queries` → migrate | Sim — JSONB real migrado | ✓ FLOWING |
| `use-flow-history` | `past`/`future` stacks | `getSnapshot()` nodes/edges RF | Sim — snapshots do grafo atual | ✓ FLOWING |
| `use-flow-clipboard` | `clipboardRef` | copy event → selected nodes/edges | Sim — seleção do grafo | ✓ FLOWING |
| `displayEdges` | `__toolbarOpen` | `edgeToolbarId` state local | Sim — derivado de double-click | ✓ FLOWING (ephemeral, stripped on save) |
| `node-frame` | `selectedNodeCount` | `useStore` RF nodes filter | Sim — contagem live de seleção | ✓ FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Migração v1→v2 | `npm test -- migrate-reactflow-json.test.ts` | 9/9 pass | ✓ PASS |
| Undo/redo stacks | `npm test -- flow-history.test.ts` | 4/4 pass | ✓ PASS |
| Clipboard remap | `npm test -- flow-clipboard.test.ts` | 4/4 pass | ✓ PASS |
| Edit guard | `npm test -- flow-edit-guard.test.ts` | 4/4 pass | ✓ PASS |
| Handle serialization | `npm test -- reactflow-serialization.test.ts` | 4/4 pass | ✓ PASS |
| Suite Phase 7 combinada | `npm test --` (5 arquivos acima) | 25/25 pass | ✓ PASS |

### Probe Execution

Step 7c: SKIPPED — fase não declara probes `scripts/*/tests/probe-*.sh`.

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|-------------|-------------|--------|----------|
| SCHM-01 | 07-01 | Tipos v2 opcionais backward-compatible | ✓ SATISFIED | `flowchart.ts` union version + campos v2 |
| SCHM-02 | 07-01 | migrateReactFlowJson em entry points | ✓ SATISFIED | 9+ call sites; testes idempotentes |
| HIST-02 | 07-02 | Ctrl+Z/Y + toolbar undo/redo | ✓ SATISFIED | Hooks + toolbar + recordSnapshot |
| HIST-01 | 07-02 | Ctrl+C/V IDs remapeados | ✓ SATISFIED | flow-clipboard + hook in-memory |
| INTR-02 | 07-03 | Pan RMB | ? NEEDS HUMAN | Props + rmbDragRef wired; QA manual pendente |
| INTR-03 | 07-03 | Cursor grab/grabbing | ? NEEDS HUMAN | CSS + classes wired; visual pendente |
| INTR-04 | 07-03 | Scroll página sem zoom wheel | ? NEEDS HUMAN | Props RF corretas; browser pendente |
| CONN-01 | 07-03 | Conexões 4 lados livres | ✓ SATISFIED | 8 handles + Loose + serialization |
| EDIT-02 | 07-04 | Label edit single-select | ✓ SATISFIED | canEditNodeLabel + node-frame guard |
| EDGE-07 | 07-04 | Toolbar edge só duplo-clique | ? NEEDS HUMAN | Código verificado; hover/dblclick UX pendente |

**Orphaned requirements:** Nenhum — todos os 10 IDs mapeados para Phase 7 aparecem nos PLAN frontmatters.

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| — | — | — | — | Nenhum TBD/FIXME/XXX ou stub detectado nos arquivos Phase 7 |

### Human Verification Required

### 1. Pan RMB no canvas

**Test:** Segurar botão direito e arrastar no pane vazio do canvas  
**Expected:** Viewport move; cursor grabbing; menu de contexto não abre durante drag  
**Why human:** Interação React Flow + browser não coberta por Vitest

### 2. Scroll wheel sobre canvas

**Test:** Rolar scroll sobre a área do fluxograma  
**Expected:** Página rola; zoom do fluxo não muda  
**Why human:** Props `zoomOnScroll={false}` verificadas em grep; efeito visual requer browser

### 3. Edge toolbar — hover vs duplo-clique

**Test:** Hover sobre edge; depois duplo-clique na mesma edge  
**Expected:** Hover não mostra toolbar; duplo-clique abre `edge-toolbar-*`  
**Why human:** State `hovered` removido no código; confirmação UX manual

### 4. Multi-select label guard

**Test:** Selecionar 2+ nós; duplo-clique no label de um deles  
**Expected:** Edição inline não abre  
**Why human:** Guard unitário verde; interação multi-select requer browser

### 5. Pan RMB sobre nó (limitação #4324)

**Test:** Iniciar pan RMB sobre nó draggable vs middle-button  
**Expected:** Documentar comportamento real conforme comentário em `canvas.tsx`  
**Why human:** Limitação upstream documentada; não automatizável

### Gaps Summary

Nenhum gap de implementação bloqueante identificado. Todos os artefatos existem, são substantivos e estão wired. A implementação cobre os 10 requirement IDs da fase com evidência de código e 25 testes unitários verdes.

Itens INTR-02/03/04 e confirmação runtime de EDGE-07 dependem de QA manual no browser (checklist `07-VALIDATION.md`). Até essa confirmação, o status permanece `human_needed` — não `gaps_found`.

---

_Verified: 2026-06-23T19:50:00Z_  
_Verifier: Claude (gsd-verifier)_
