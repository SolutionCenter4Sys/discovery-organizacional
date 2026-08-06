# Phase 8: Visual e Alinhamento Profissional — Research

**Researched:** 2026-06-23  
**Domain:** Editor React Flow — helper lines OSS, markers SVG, tipos de edge, WYSIWYG label, design blueprint  
**Confidence:** HIGH (codebase auditado + tipos `@xyflow/react` verificados em `node_modules`); MEDIUM em estética blueprint (decisão visual ORG)

## Summary

A Fase 8 transforma o editor de fluxograma de um canvas funcional dark-theme Foursys em uma experiência de **blueprint técnico profissional**: alinhamento visual ao arrastar, setas direcionais em todas as edges, painel de estilo de edge (não só ciclo), labels WYSIWYG e handles de resize discretos. **Nenhum pacote npm novo é necessário** — tudo se apoia em `@xyflow/react ^12.10.2` já instalado (registry: `12.11.1` em 2026-06-23) [VERIFIED: npm registry].

O gap mais crítico versus o estado atual (`canvas.tsx`, `node-frame.tsx`, `editable-edge.tsx`, `flowchart.ts`) é triplo: (1) **helper lines** — o exemplo oficial React Flow é **Pro-only** [CITED: reactflow.dev/examples/interaction/helper-lines]; a implementação deve ser custom (~150 LOC) inspirada em padrões OSS comunitários (Langflow, containerlab); (2) **markers e tipo `step`** — `toRfEdges`/`toFlowEdge` não persistem `markerEnd`; edges novas não recebem seta; `EditableEdge` cicla só 3 tipos e ignora `step`; (3) **WYSIWYG** — o `<input>` de edição adiciona borda/padding que o `<div>` salvo não tem.

**Dependência forte da Fase 7:** `migrateReactFlowJson()`, campos opcionais v2 em `ReactFlowEdge`/`FlowEdgeData` (`markerEnd`, `markerStart`), toolbar de edge só em duplo-clique (EDGE-07), undo/redo capturando alterações de edge. Nenhum desses artefatos existe no codebase hoje (`migrateReactFlowJson` — grep zero matches). O planner deve tratar Fase 7 como pré-requisito hard ou incluir stubs mínimos de schema na Wave 0 da Fase 8.

**Primary recommendation:** Extrair lógica pura testável em `src/lib/flowchart/helper-lines.ts` + `marker-utils.ts`; integrar overlay + snap em `CanvasInner`; estender `EditableEdge` com painel de propriedades (tipo + marker); refatorar label edit para `contentEditable` ou textarea sem chrome; tokens CSS dedicados `--flow-canvas-*` e paleta neutra em `globals.css` + `toolbar.tsx`.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Helper lines + snap ao arrastar | Browser / Client (`CanvasInner`) | Domínio puro (`helper-lines.ts`) | Cálculo de alinhamento é local ao drag; snap altera `position` via `onNodeDrag` |
| Renderização das guias SVG/canvas | Browser / Client (`HelperLinesOverlay`) | — | Overlay usa `useStore` viewport transform; não persiste |
| Markers direcionais (default + per-edge) | Browser / Client (`ReactFlow` + `EditableEdge`) | Domínio (`marker-utils.ts`) | React Flow renderiza markers SVG; persistência em `reactflow_json` |
| Painel tipo de edge + marker | Browser / Client (`EditableEdge`) | API (`EditorActionsContext`) | UI no edge-type; mutations via context → `setEdges` |
| Serialização markers/tipo edge | Domínio (`toFlowEdge`/`toRfEdges`) | DB (JSON blob) | Campos top-level RF + espelho em `data` para round-trip |
| WYSIWYG label nó | Browser / Client (`NodeFrame`) | — | Edição inline no node component |
| Resize handles elegantes | Browser / Client (`NodeResizer` props) | CSS tokens | Apenas styling; dimensões já persistem |
| Visual blueprint + paleta | Browser / Client (CSS + `toolbar.tsx`) | Design tokens (`globals.css`) | Tema visual; shell app Foursys pode permanecer dark |
| Schema v2 / migração legado | Domínio (`migrateReactFlowJson`) | API load/autosave | Entregue pela Fase 7; Fase 8 consome |

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| INTR-01 | Helper lines H/V + snap OSS | Padrão Langflow/containerlab; overlay canvas; lib pura `helper-lines.ts`; Pro example **não** copiável |
| EDGE-03 | Seta em toda edge | `defaultEdgeOptions.markerEnd` + migração legado; `toRfEdges` round-trip |
| EDGE-04 | Tipo bezier/straight/step/smoothstep via painel | Registrar `step` em `EDGE_TYPES`; `getSmoothStepPath({ borderRadius: 0 })`; substituir `cycleCurve` por select |
| EDGE-05 | Markers configuráveis (tipo, tamanho, cor) | API `EdgeMarker` + `MarkerType`; painel no `EditableEdge`; persist `markerEnd` object |
| EDIT-01 | Label WYSIWYG sem borda fantasma | Remover chrome do input; `contentEditable` com `textBlockStyle` idêntico |
| EDIT-03 | Resize handles finos | `NodeResizer` 4–5px, cor neutra, sem accent laranja |
| DSGN-01 | Visual estilo React Flow limpo | Tokens `--flow-canvas-*`; grid sutil; Controls/MiniMap CSS; desacoplar do radial gradient atual |
| DSGN-02 | Paleta neutra profissional | Refatorar `toolbar.tsx` + tokens `--flow-node-*` menos saturados |
</phase_requirements>

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `@xyflow/react` | ^12.10.2 (lock); npm latest 12.11.1 | Canvas, markers, paths, NodeResizer | Stack locked; exports verificados: `MarkerType`, `getSmoothStepPath`, `StepEdge`, `useStore` |
| React | 19.2.4 | UI components | Stack projeto |
| Vitest | 3.2.4 | Testes lógica pura helper-lines/markers | Já configurado; `environment: node` |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| Nenhum novo | — | — | Fase 8 é 100% código + CSS |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Helper lines custom OSS | React Flow Pro example | Pro explícito out-of-scope; licença paga |
| `<input>` WYSIWYG | Tiptap | Overkill para label single-line; Tiptap reservado Fase 11 |
| Ciclo de tipos na toolbar | Dropdown no painel | EDGE-04 exige painel explícito com 4 opções |
| Cores BPM saturadas | Monocromático total | Perde distinção semântica de tipos; usar **tons muted** não grayscale |

**Installation:** Nenhuma — fase code-only.

**Version verification:**
```bash
npm view @xyflow/react version  # → 12.11.1 (2026-06-23)
```

## Package Legitimacy Audit

> Fase 8 **não instala pacotes externos**. Seção incluída por conformidade do protocolo.

| Package | Registry | slopcheck | Disposition |
|---------|----------|-----------|-------------|
| *(nenhum)* | — | — | N/A |

**Packages removed due to slopcheck [SLOP] verdict:** none  
**Packages flagged as suspicious [SUS]:** none

## Project Constraints (from .cursor/rules/)

- **Human-first:** editor nunca bloqueado por IA; alterações visuais não podem exigir LLM [flowchart-asis.mdc]
- **`reactflow_json` canônico** na edição; Mermaid derivado unidirecionalmente (`reactFlowToMermaid`, sempre `flowchart LR`) [flowchart-asis.mdc]
- **Sem React Flow Pro** [REQUIREMENTS.md Out of Scope]
- **Sem Supabase SDK**; persistência via API/`flowchart-queries.ts` [database-stack.mdc]
- **Queries fluxograma** só em `flowchart-queries.ts` [flowchart-asis.mdc]
- **Kebab-case** módulos; `"use client"` em componentes interativos [CONVENTIONS.md]
- **GSD:** alterações de contrato público → atualizar `.cursor/docs/` se exports/rotas mudarem [product-context.mdc]

## Architecture Patterns

### System Architecture Diagram

```text
[Analista arrasta nó]
        ↓
[onNodeDrag — CanvasInner]
        ↓
[computeHelperLines + snapPosition] ← src/lib/flowchart/helper-lines.ts (puro)
        ↓
[apply position snap via setNodes / node change]
        ↓
[HelperLinesOverlay — canvas/SVG com useStore transform]
        ↓
[onNodeDragStop — clear lines]

[Analista duplo-clica edge — EDGE-07 Phase 7]
        ↓
[EditableEdge painel: tipo | marker | label | exception]
        ↓
[EditorActions: changeEdgeType | setEdgeMarker]
        ↓
[edges state → currentJson → autosave reactflow_json]

[Load fluxograma legado]
        ↓
[migrateReactFlowJson — Phase 7]
        ↓
[default markerEnd ArrowClosed se ausente]
        ↓
[toRfEdges com markerEnd + type step]
```

### Recommended Project Structure

```
src/
├── lib/flowchart/
│   ├── helper-lines.ts          # NOVO — getHelperLines, getSnapPosition (puro)
│   ├── helper-lines.test.ts     # NOVO — Vitest
│   ├── marker-utils.ts          # NOVO — serialize/deserialize EdgeMarker ↔ JSON
│   └── marker-utils.test.ts     # NOVO
├── components/processes/flowchart/editor/
│   ├── canvas.tsx               # MOD — onNodeDrag, defaultEdgeOptions, blueprint bg
│   ├── helper-lines-overlay.tsx # NOVO — render guias
│   ├── edge-types/
│   │   ├── editable-edge.tsx    # MOD — painel tipo/marker, step path, dbl-click only
│   │   └── index.ts             # MOD — registrar step
│   ├── node-types/
│   │   └── node-frame.tsx       # MOD — WYSIWYG, NodeResizer fino
│   ├── editor-actions-context.tsx # MOD — setEdgeMarker
│   └── toolbar.tsx              # MOD — paleta DSGN-02
├── types/flowchart.ts           # MOD — step type, marker fields (Phase 7 overlap)
└── app/globals.css              # MOD — --flow-canvas-*, --flow-node-* muted
```

### Pattern 1: Helper Lines OSS (sem Pro)

**What:** Hook + lib pura calculam alinhamento entre bounding boxes (top/center/bottom, left/center/right) com threshold 5px; overlay desenha linhas respeitando zoom/pan.

**When to use:** `onNodeDrag` + `onNodeDragStop` no `ReactFlow`.

**Algoritmo (referência Langflow, MIT):** [CITED: github.com/langflow-ai/langflow helper-lines.ts]

```typescript
// src/lib/flowchart/helper-lines.ts — padrão OSS comunitário
const SNAP_DISTANCE = 5;

export interface HelperLinesState {
  horizontal?: { position: number; anchor: "top" | "center" | "bottom" };
  vertical?: { position: number; anchor: "left" | "center" | "right" };
}

export function getNodeBounds(node: NodeBoundsInput): Rect {
  const w = node.width ?? node.measured?.width ?? 140;
  const h = node.height ?? node.measured?.height ?? 52;
  return {
    left: node.position.x,
    right: node.position.x + w,
    top: node.position.y,
    bottom: node.position.y + h,
    centerX: node.position.x + w / 2,
    centerY: node.position.y + h / 2,
  };
}

// Para cada outro nó: comparar 3 linhas H + 3 linhas V; manter a mais próxima dentro do threshold
// getSnapPosition ajusta x/y conforme anchor (top→y=position, center→y=position-h/2, etc.)
```

**Render overlay (padrão columbiafacts):** [CITED: github.com/columbiafacts/columbiafacts.org HelperLines.tsx]

```typescript
// helper-lines-overlay.tsx
import { useStore } from "@xyflow/react";

const transformSelector = (s: ReactFlowState) => s.transform;

// Canvas absoluto pointer-events:none; strokeStyle var(--flow-helper-line)
// vertical: x = flowX * transform[2] + transform[0]
// horizontal: y = flowY * transform[2] + transform[1]
```

**Snap:** Aplicar em `onNodeDrag` retornando position ajustada **ou** via `applyNodeChanges` com position override — preferir padrão RF `onNodeDrag={(e, node) => { const snap = getSnapPosition(...); setHelperLines(...); if (snap) setNodes(...) }}` com cuidado para não loop infinito (comparar delta antes de set).

**Performance 100+ nós:** Loop O(n) por frame — ~100 comparações × 6 checks ≈ 600 ops, trivial em JS. Otimizações opcionais: excluir `type === "lane"`, early-exit se threshold não atingido, `requestAnimationFrame` throttle. Spatial index **não necessário** abaixo de ~300 nós [ASSUMED — validar em UAT com grafo real].

### Pattern 2: Markers direcionais (EDGE-03/05)

**What:** Toda edge recebe `markerEnd` default; analista altera por edge via painel.

**API verificada:** [VERIFIED: node_modules/@xyflow/system/dist/esm/types/edges.d.ts]

```typescript
import { MarkerType, type EdgeMarker } from "@xyflow/react";

// MarkerType enum — APENAS dois valores nativos:
// MarkerType.Arrow        → "arrow"       (OpenArrow nos critérios de sucesso)
// MarkerType.ArrowClosed  → "arrowclosed" (seta fechada)

type FlowMarkerPreset = "arrow" | "arrowclosed" | "none";

// Default global no ReactFlow:
defaultEdgeOptions={{
  markerEnd: { type: MarkerType.ArrowClosed, width: 20, height: 20 },
  type: "smoothstep",
}}

// Per-edge com tamanho/cor (EDGE-05):
markerEnd: {
  type: MarkerType.Arrow,
  color: "var(--flow-edge-default)",
  width: 16,
  height: 16,
  strokeWidth: 1.5,
}
// none → markerEnd: undefined
```

**Persistência em `reactflow_json`:**

```typescript
// ReactFlowEdge — estender (Phase 7 SCHM-01)
export interface ReactFlowEdge {
  // ...existente...
  markerEnd?: EdgeMarkerJson;
  markerStart?: EdgeMarkerJson;
}

type EdgeMarkerJson =
  | { type: "arrow" | "arrowclosed"; color?: string; width?: number; height?: number }
  | null;

// toRfEdges: markerEnd top-level para RF runtime
// toFlowEdge: serializar markerEnd de edge RF ou data.markerEnd fallback
// migrateReactFlowJson: if (!edge.markerEnd) edge.markerEnd = { type: "arrowclosed" }
```

**Nota:** Não existe `MarkerType.OpenArrow` — mapear UI "OpenArrow" → `MarkerType.Arrow` [VERIFIED: reactflow.dev/api-reference/types/marker-type].

### Pattern 3: Painel de tipo de edge (EDGE-04)

**Gap atual:** `cycleCurve()` rota `smoothstep → bezier → straight` (3 tipos); falta `step`; UX é botão ciclo, não painel.

**Step edge:** Built-in `StepEdge` = `SmoothStepEdge` com `borderRadius: 0` [VERIFIED: node_modules/@xyflow/react/dist/esm/index.mjs]. Registrar:

```typescript
// edge-types/index.ts
export const EDGE_TYPES: EdgeTypes = {
  smoothstep: EditableEdge,
  default: EditableEdge,  // bezier runtime
  bezier: EditableEdge,
  straight: EditableEdge,
  step: EditableEdge,     // NOVO
};

// editable-edge.tsx getPathFor
case "step":
  result = getSmoothStepPath({ ...args, borderRadius: 0 });
  break;
```

**Painel (substituir cycle button):** Segment control ou `<select>` com 4 labels pt-BR: Bezier (default), Reta, Step, Smooth step. Desabilitado quando edge não selecionada por duplo-clique (EDGE-07).

### Pattern 4: WYSIWYG label (EDIT-01)

**Gap atual:** Modo edição usa `<input>` com `border: 1px solid rgba(255,255,255,0.4)` e `padding: 2px 4px` — difere do `<div>` display [VERIFIED: node-frame.tsx L444–465].

**Recomendação:** `contentEditable` `<div>` compartilhando **exatamente** `textBlockStyle` + `fontWeight: 500`, sem border/padding extra:

```typescript
// node-frame.tsx — padrão WYSIWYG
{editing ? (
  <div
    ref={editRef}
    contentEditable
    suppressContentEditableWarning
    onBlur={commit}
    onKeyDown={handleKeyDown}
    style={{
      ...textBlockStyle,
      outline: "none",
      cursor: "text",
      minHeight: "1.3em",
    }}
  >
    {draft}
  </div>
) : (
  <div style={textBlockStyle}>{nodeData.label}</div>
)}
```

Alternativa aceitável: `<textarea rows={1}>` com `border: none`, `padding: 0`, `resize: none`, `fieldSizing: content` (Chrome) — testar cross-browser.

**Multi-line:** Labels longos em decision/denseCard podem precisar wrap — `contentEditable` herda `wordBreak` do `textBlockStyle`.

### Pattern 5: Blueprint visual (DSGN-01/02)

**Estado atual:** Canvas `#0d1b2a` + radial gradient azul; nós BPM cores saturadas (verde/vermelho/azul forte); paleta com `borderTop 3px solid` colorido; badge IA roxo proeminente [VERIFIED: canvas.tsx L844–849, globals.css L56–76, toolbar.tsx L73–76].

**Direção React Flow site:** Fundo claro/neutro, dot grid sutil, edges cinza fino, controles minimalistas, tipografia system-ui [ASSUMED — inspecção visual site; não copiar tema claro se quebrar shell Foursys].

**Recomendação híbrida "blueprint técnico":**

| Elemento | Atual | Alvo |
|----------|-------|------|
| Canvas bg | `#0d1b2a` + radial dots | `#0f1419` ou `#1a1d21` + `BackgroundVariant.Dots` gap 20, cor `rgba(255,255,255,0.08)` |
| Edges | `#94a3b8` | `#64748b` 1.5px |
| Node fills | Saturados | Tons -30% saturação; fundo `rgba(255,255,255,0.04)` + borda 1.5px tipo-cor |
| Paleta lateral | Cards coloridos | Ícones outline; swatch 2px; bg `surface-2` uniforme |
| NodeResizer | 8px laranja | 5px `#64748b` / `#94a3b8` |
| Helper lines | — | `#3b82f6` ou `#60a5fa` 1px dashed |
| AI overlay | Roxo 18% | Manter funcional mas reduzir opacidade default para 10% em DSGN pass |

Novos tokens sugeridos em `globals.css`:

```css
--flow-canvas-bg: #12151a;
--flow-canvas-grid: rgba(255, 255, 255, 0.06);
--flow-helper-line: #3b82f6;
--flow-node-action: rgba(59, 130, 246, 0.12);
--flow-node-action-border: #3b82f6;
/* repetir padrão muted para demais tipos */
```

### Anti-Patterns to Avoid

- **Copiar código Pro helper-lines:** Exemplo oficial exige licença Pro [CITED: reactflow.dev] — implementar do zero com referência OSS.
- **Persistir markers só em `data`:** React Flow lê `markerEnd` top-level; duplicar em `data` apenas se necessário para export Mermaid/import round-trip.
- **Manter toolbar edge no hover:** Conflita EDGE-07 (Phase 7); Fase 8 deve assumir `selected` via duplo-clique apenas.
- **Hand-roll SVG arrow markers:** Usar `MarkerType` nativo — RF gera `<defs>` automaticamente.
- **Trocar `version: 1` do schema:** SCHM-01 mantém version 1; campos opcionais bastam.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Arrowhead SVG | Custom `<marker>` paths | `MarkerType` + `markerEnd` prop | RF gerencia defs, orient, strokeWidth |
| Step path geometry | Path manual | `getSmoothStepPath({ borderRadius: 0 })` | Idêntico ao `StepEdge` interno |
| Viewport transform p/ overlay | Math manual frágil | `useStore(s => s.transform)` | Sincronizado com pan/zoom RF |
| Undo para snap drag | Snapshot por pixel | Phase 7 debounced snapshot no dragStop | Evita 60 snapshots/segundo |
| Rich text label | Tiptap no label | contentEditable mínimo | EDIT-01 é plain text WYSIWYG |

## Common Pitfalls

### Pitfall 1: Exemplo oficial helper lines é Pro

**What goes wrong:** Copiar paste do example React Flow viola licença / não está no repo OSS.  
**Why it happens:** Documentação antiga do projeto (STACK.md) afirmava OSS incorretamente.  
**How to avoid:** Implementar algoritmo Langflow + overlay columbiafacts; não importar de `@xyflow/pro`.  
**Warning signs:** Dependência `@xyflow/pro` no package.json.

### Pitfall 2: markerEnd não persiste no autosave

**What goes wrong:** Setas aparecem na sessão mas somem após reload.  
**Why it happens:** `toFlowEdge` (canvas.tsx L1036) omite `markerEnd`.  
**How to avoid:** Estender `toRfEdges`/`toFlowEdge`; teste round-trip Vitest.  
**Warning signs:** JSON salvo sem chave `markerEnd`.

### Pitfall 3: Snap + undo conflitam

**What goes wrong:** Ctrl+Z restaura posição pre-snap ou duplica history entries.  
**Why it happens:** Snap em cada `onNodeDrag` frame dispara history.  
**How to avoid:** Push undo snapshot apenas em `onNodeDragStop` (Phase 7 pattern).  
**Warning signs:** Undo "pula" alinhamentos intermediários.

### Pitfall 4: WYSIWYG quebra em diamond/circle clip-path

**What goes wrong:** Cursor desalinhado em formas clipadas.  
**Why it happens:** `contentEditable` dentro de `clipPath` polygon.  
**How to avoid:** Manter edição no `textBlockStyle` central (já clipped); testar decision + start.  
**Warning signs:** Texto cortado ou caret fora do losango.

### Pitfall 5: Performance drag com swimlanes

**What goes wrong:** Helper lines comparam lane containers gigantes.  
**Why it happens:** Lanes são nodes `type: lane` no grafo.  
**How to avoid:** Filtrar `node.type === "lane"` e `parentId` lanes no cálculo.  
**Warning signs:** Snap errático ao arrastar near lane headers.

## Code Examples

### Default markers + migração

```typescript
// migrate-reactflow-json.ts (Phase 7 — consumido pela Fase 8)
import { MarkerType } from "@xyflow/react";

const DEFAULT_MARKER = {
  type: MarkerType.ArrowClosed,
  width: 18,
  height: 18,
} as const;

export function migrateReactFlowJson(json: ReactFlowJson): ReactFlowJson {
  return {
    ...json,
    edges: json.edges.map((e) => ({
      ...e,
      markerEnd: e.markerEnd ?? DEFAULT_MARKER,
      type: e.type ?? "smoothstep",
    })),
  };
}
```

### toRfEdges com markers

```typescript
// canvas.tsx — estender toRfEdges
function toRfEdges(src: ReactFlowEdge[]): Edge[] {
  return src.map((e) => ({
    id: e.id,
    source: e.source,
    target: e.target,
    type: e.type ?? "smoothstep",
    markerEnd: e.markerEnd ?? { type: MarkerType.ArrowClosed, width: 18, height: 18 },
    // ...
  }));
}
```

### NodeResizer fino (EDIT-03)

```typescript
<NodeResizer
  isVisible={selected}
  handleStyle={{
    width: 5,
    height: 5,
    borderRadius: 1,
    background: "var(--flow-canvas-grid)",
    border: "1px solid rgb(var(--c-text-muted))",
  }}
  lineStyle={{ borderColor: "rgb(var(--c-text-muted))", borderWidth: 1 }}
/>
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Helper lines Pro-only | OSS community implementations | RF docs 2026-06 | Custom ~150 LOC |
| Edge type cycle (3) | Panel 4 tipos incl. step | Phase 8 | EDGE-04 compliance |
| Input com border edit | contentEditable WYSIWYG | Phase 8 | EDIT-01 |
| Dark saturated BPM | Muted blueprint tokens | Phase 8 | DSGN-01/02 |

**Deprecated/outdated:**
- STACK.md claim "helper lines example OSS" — **corrigido**: example é Pro [CITED: reactflow.dev]

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Phase 7 entrega `migrateReactFlowJson` antes da execução | Summary | Edges legadas sem seta; planner precisa Wave 0 schema |
| A2 | EDGE-07 (toolbar só dbl-click) entregue na Phase 7 | Patterns | Hover toolbar conflita com painel edge |
| A3 | O(n) helper lines OK para 100+ nós | Pattern 1 | Lag perceptível — throttle ou spatial hash |
| A4 | "OpenArrow" = `MarkerType.Arrow` | Markers | UI label mismatch |
| A5 | Blueprint pode permanecer dark muted (não claro RF) | DSGN | ORG pode preferir canvas claro — validar UAT |
| A6 | Labels são single-line plain text | WYSIWYG | denseCard multi-line precisa textarea |

## Open Questions (RESOLVED)

1. **Canvas claro vs dark blueprint?** → **RESOLVED: dark blueprint**
   - Decisão: viewport do canvas usa tokens `--flow-canvas-*` dark neutro (`#141824` per 08-UI-SPEC); shell Foursys e paleta lateral permanecem dark harmonizados — não migrar para tema claro estilo RF site nesta fase.
   - Plano: 08-04 Task 1–2 aplicam tokens; UAT U9 valida com analista ORG.

2. **EDGE-05 escopo "markerStart"?** → **RESOLVED: deferido**
   - Decisão: implementar apenas `markerEnd` (tipo/tamanho/cor) na Fase 8; controle `markerStart` **fora de escopo** — não exibir no painel edge (08-02 Task 3, 08-UI-SPEC §2).

3. **Ordem de execução se Phase 7 atrasar?** → **RESOLVED: stub inline em 08-02**
   - Decisão: Wave 0 mínima embutida em **08-02 Task 1** — criar `migrate-reactflow-json.ts` stub se Phase 7 não entregou; tipos v2 opcionais + default markerEnd/type antes de wiring canvas.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | Build/test | ✓ | v23.8.0 (env) | — |
| npm | Scripts | ✓ | (bundled) | — |
| Vitest | Unit tests | ✓ | 3.2.4 | — |
| @xyflow/react | Canvas | ✓ | ^12.10.2 | — |
| React Flow Pro | Helper lines example | ✗ | — | OSS custom (obrigatório) |

**Missing dependencies with no fallback:** none  
**Missing dependencies with fallback:** React Flow Pro → implementação OSS custom

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | Vitest 3.2.4 |
| Config file | `vitest.config.ts` |
| Quick run command | `npx vitest run src/lib/flowchart/helper-lines.test.ts src/lib/flowchart/marker-utils.test.ts` |
| Full suite command | `npm test` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| INTR-01 | Snap top/center/bottom alinha dentro 5px | unit | `npx vitest run src/lib/flowchart/helper-lines.test.ts -x` | ❌ Wave 0 |
| INTR-01 | Ignora self e lanes no cálculo | unit | idem | ❌ Wave 0 |
| EDGE-03 | migrate adiciona markerEnd default | unit | `npx vitest run src/lib/flowchart/migrate-reactflow-json.test.ts -x` | ❌ Wave 0 (Phase 7) |
| EDGE-03/05 | toFlowEdge round-trip markerEnd color/width | unit | `npx vitest run src/lib/flowchart/marker-utils.test.ts -x` | ❌ Wave 0 |
| EDGE-04 | getPathFor step usa borderRadius 0 | unit | `npx vitest run src/lib/flowchart/edge-path.test.ts -x` | ❌ Wave 0 |
| EDIT-01 | Sem border no modo edit | manual UAT | checklist abaixo | — |
| EDIT-03 | Handles ≤5px visíveis | manual UAT | checklist | — |
| DSGN-01/02 | Tokens CSS aplicados | manual UAT + optional snapshot | checklist | — |

### Sampling Rate

- **Per task commit:** `npx vitest run src/lib/flowchart/helper-lines.test.ts src/lib/flowchart/marker-utils.test.ts`
- **Per wave merge:** `npm test`
- **Phase gate:** Full suite green + UAT manual checklist completo

### Wave 0 Gaps

- [ ] `src/lib/flowchart/helper-lines.ts` + `helper-lines.test.ts` — INTR-01
- [ ] `src/lib/flowchart/marker-utils.ts` + test — EDGE-03/05
- [ ] `src/lib/flowchart/migrate-reactflow-json.ts` + test — dependência Phase 7 (stub se necessário)
- [ ] Extrair `getPathFor` step case para `edge-path.ts` testável — EDGE-04
- [ ] Atualizar `round-trip.test.ts` para assertar `markerEnd` preservado

### Manual UAT Checklist (Nyquist dimensions)

| # | Passos | Req |
|---|--------|-----|
| U1 | Arrastar nó action alinhando centro com outro → linha azul H/V + snap | INTR-01 |
| U2 | Zoom 50%/150% → linhas alinhadas corretamente | INTR-01 |
| U3 | Grafo 100+ nós importado → drag fluido (<16ms percepção) | INTR-01 |
| U4 | Nova edge → seta no target visível | EDGE-03 |
| U5 | Duplo-clique edge → painel → trocar OpenArrow/Arrow/None | EDGE-03/05 |
| U6 | Painel → step/straight/bezier/smoothstep muda traçado | EDGE-04 |
| U7 | Duplo-clique nó → editar label → sem borda extra; fonte idêntica | EDIT-01 |
| U8 | Selecionar nó → handles resize discretos 5px | EDIT-03 |
| U9 | Comparar canvas com screenshot RF reference → grid limpo | DSGN-01 |
| U10 | Paleta lateral neutra, sem "cara de chatbot" | DSGN-02 |

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | — |
| V3 Session Management | no | — |
| V4 Access Control | no | Fase UI-only |
| V5 Input Validation | yes | Label text plain; strip HTML se contentEditable (`textContent` only) |
| V6 Cryptography | no | — |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| XSS via contentEditable label | Tampering/Spoofing | Commit via `textContent`; não usar `innerHTML`; sanitize on blur |
| Clipboard marker JSON injection | Tampering | Tipos TS + migrate valida shape marker |

## Phase 7 Dependency Inventory (Runtime State)

> Fase 8 **não** é rename/migration de strings — inventário foca em contratos que Phase 7 deve entregar.

| Category | Items Found | Action Required |
|----------|-------------|------------------|
| Stored data | `reactflow_json` v1 sem `markerEnd` em edges legadas | `migrateReactFlowJson()` na load (Phase 7 SCHM-02) |
| Live service config | Nenhum | — |
| OS-registered state | Nenhum | — |
| Secrets/env vars | Nenhum novo | — |
| Build artifacts | Nenhum | — |

**Campos schema v2 que Fase 8 espera (SCHM-01):**

```typescript
// ReactFlowEdge — top-level
markerEnd?: EdgeMarkerJson;
markerStart?: EdgeMarkerJson;
type: ReactFlowEdgeType; // incl. "step"

// FlowEdgeData — espelho opcional para import round-trip (Phase 9)
markerEnd?: string | EdgeMarkerJson;
controlPoints?: Array<{ x: number; y: number }>; // Phase 10, não Fase 8
```

**Comportamentos Phase 7 assumidos:**

- `EDGE-07`: toolbar edge só após duplo-clique (remover `hovered` trigger)
- `HIST-02`: undo/redo inclui alterações marker/tipo edge
- `CONN-01`: handles 4 lados (markers devem orientar corretamente com `sourcePosition`)

## Sources

### Primary (HIGH confidence)

- `node_modules/@xyflow/system/dist/esm/types/edges.d.ts` — MarkerType, EdgeMarker, markerEnd API
- `node_modules/@xyflow/react/dist/esm/index.mjs` — StepEdge = SmoothStep borderRadius 0; exports
- `src/components/processes/flowchart/editor/canvas.tsx` — baseline toRfEdges, bg, onConnect
- `src/components/processes/flowchart/editor/edge-types/editable-edge.tsx` — cycleCurve gap
- `src/components/processes/flowchart/editor/node-types/node-frame.tsx` — WYSIWYG gap, NodeResizer 8px
- `src/types/flowchart.ts` — schema v1 atual
- `src/app/globals.css` — tokens `--flow-node-*`
- [reactflow.dev/api-reference/types/marker-type](https://reactflow.dev/api-reference/types/marker-type) — MarkerType enum
- [reactflow.dev/examples/interaction/helper-lines](https://reactflow.dev/examples/interaction/helper-lines) — **Pro-only** confirmation

### Secondary (MEDIUM confidence)

- [github.com/langflow-ai/langflow helper-lines.ts](https://github.com/langflow-ai/langflow/blob/8dbcbb09/src/frontend/src/pages/FlowPage/components/PageComponent/helpers/helper-lines.ts) — algoritmo snap OSS
- [github.com/columbiafacts/columbiafacts.org HelperLines.tsx](https://github.com/columbiafacts/columbiafacts.org/blob/main/HelperLines.tsx) — overlay canvas pattern
- `.planning/research/ARCHITECTURE.md` — patterns schema extension, helper lines component
- `.planning/phases/10-path-editavel-proximity-connect/10-RESEARCH.md` — dependências cruzadas

### Tertiary (LOW confidence)

- Estética exata "React Flow site" em dark mode — validar com ORG [ASSUMED]

## Metadata

**Confidence breakdown:**
- Standard stack: **HIGH** — zero deps novos; API verificada em node_modules
- Architecture: **HIGH** — codebase auditado; gaps documentados com file:line
- Pitfalls: **HIGH** — Pro vs OSS verificado; persistência marker confirmada ausente
- Design/DSGN: **MEDIUM** — direção visual requer validação ORG

**Research date:** 2026-06-23  
**Valid until:** 2026-07-23 (API RF estável; revisar se bump major @xyflow)

---

## RESEARCH COMPLETE

**Phase:** 8 — Visual e Alinhamento Profissional  
**Confidence:** HIGH (implementação técnica) / MEDIUM (design visual)

### Key Findings

- Exemplo oficial helper lines é **React Flow Pro** — implementação OSS custom obrigatória (~150 LOC, padrão Langflow + overlay canvas).
- `markerEnd` **não persiste** hoje — `toFlowEdge`/`toRfEdges` devem ser estendidos; `MarkerType` só tem `Arrow` (open) e `ArrowClosed`.
- `EditableEdge` falta tipo **`step`** e painel EDGE-04; ciclo de 3 tipos é insuficiente.
- WYSIWYG quebrado por `<input>` com borda — migrar para `contentEditable` sem chrome extra.
- **Zero pacotes novos**; dependência hard da Fase 7 (`migrateReactFlowJson`, EDGE-07 dbl-click toolbar).

### File Created

`.planning/phases/08-visual-alinhamento-profissional/08-RESEARCH.md`

### Confidence Assessment

| Area | Level | Reason |
|------|-------|--------|
| Standard Stack | HIGH | @xyflow/react verificado; sem deps novas |
| Architecture | HIGH | Gaps mapeados em arquivos existentes |
| Pitfalls | HIGH | Pro license + persistência confirmados |
| Design | MEDIUM | Tokens propostos; validação ORG pendente |

### Open Questions (RESOLVED)

- Canvas blueprint: **dark muted** (`#141824`) — ver § Open Questions acima
- markerStart: **deferido** fora da Fase 8
- Phase 7 fallback: **stub inline em 08-02 Task 1**

### Ready for Planning

Research complete. Planner can now create PLAN.md files.
