# Phase 7: Fundação do Editor Interativo — Research

**Researched:** 2026-06-23  
**Domain:** Schema v2 `ReactFlowJson`, histórico undo/redo, clipboard, navegação canvas (@xyflow/react 12), conexões livres  
**Confidence:** HIGH (API RF verificada em docs oficiais + audit do codebase; undo/copy são padrões Pro reimplementados OSS)

## Summary

A Fase 7 estabelece a **fundação interativa** do milestone v2.0: schema JSON backward-compatible (SCHM-01/02), atalhos profissionais (HIST-01/02), navegação estilo whiteboard (INTR-02/03/04), conexões livres em 4 lados (CONN-01), guard de edição inline (EDIT-02) e toolbar de edge só em duplo-clique (EDGE-07). O editor atual (`canvas.tsx`) já usa `@xyflow/react` ^12.10.2 com `useNodesState`/`useEdgesState`, autosave via `useFlowDraft`, handles L/R apenas, `panOnDrag={[1]}` (middle), `zoomOnScroll` + `preventScrolling` (captura scroll), e toolbar de edge em hover.

**Schema v2:** estender `ReactFlowJson` com `version: 1 | 2` (persistir como `2` após primeira edição), campos opcionais em nós/edges, e função pura `migrateReactFlowJson()` centralizada em `src/lib/flowchart/migrate-reactflow-json.ts`. Zero migração SQL — JSONB aceita campos novos. Entry points obrigatórios: leitura (`getCurrentFlowchart` ou wrapper client), bootstrap canvas, restore draft, publish/autosave PUT, import apply (`upload-document/apply`, Miro, `from-import`).

**Undo/redo e copy/paste:** React Flow expõe exemplos **Pro** (`useUndoRedo`, copy/paste) — **não exportados no OSS** [CITED: reactflow.dev/examples/interaction/undo-redo]. Orchestra deve implementar hooks próprios (`useFlowHistory`, `useFlowClipboard`) com snapshot `{nodes, edges}` e listeners `window` + `useKeyPress`, seguindo o padrão documentado nos issues #4961/#4986 [CITED: github.com/xyflow/xyflow]. Integrar com `useFlowDraft`: undo altera `currentJson` → debounce de rascunho (comportamento desejado).

**Pan/scroll:** INTR-04 exige inverter config atual: `zoomOnScroll={false}`, `preventScrolling={false}`, `panOnScroll={false}`; pan via `panOnDrag={[1, 2]}` (middle + RMB) [CITED: reactflow.dev/api-reference/react-flow]. Suprimir menu de contexto durante drag RMB com threshold de pixels (~5px) — padrão click-vs-drag. **Limitação conhecida:** pan RMB iniciado **sobre nó** pode falhar por classe `nopan` no React Flow (#4324) [CITED: github.com/xyflow/xyflow/issues/4324]; middle-button pan sobre nó funciona (#5715). Plano deve validar manualmente e documentar fallback se necessário.

**Primary recommendation:** Criar `migrate-reactflow-json.ts` + testes Vitest primeiro; depois hooks `useFlowHistory`/`useFlowClipboard`; reconfigurar props do `<ReactFlow>`; extrair handles 4-lados + `ConnectionMode.Loose`; ajustar `node-frame.tsx` e `editable-edge.tsx` para EDIT-02/EDGE-07; adicionar botões undo/redo em `toolbar.tsx`.

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| SCHM-01 | `ReactFlowJson` v2 com campos opcionais backward-compatible | Seção Schema v2 + tipos em `flowchart.ts` + union `version: 1 \| 2` |
| SCHM-02 | `migrateReactFlowJson()` em todos entry points | Mapa de entry points + wrapper em `getCurrentFlowchart` / canvas load / import apply |
| HIST-01 | Ctrl+C/V copy/paste com IDs remapeados | Hook `useFlowClipboard` + util `remapPastedGraph` + testes unitários |
| HIST-02 | Ctrl+Z/Y + toolbar undo/redo | Hook `useFlowHistory` snapshot-based + botões toolbar + `useKeyPress` |
| INTR-02 | Pan segurando RMB | `panOnDrag={[1, 2]}` + supressão context menu em drag |
| INTR-03 | Cursor grab/grabbing | CSS wrapper + classe durante pan (`is-middle-panning` existente, estender para RMB) |
| INTR-04 | Scroll rola página; zoom/pan só RMB/middle | `zoomOnScroll={false}`, `preventScrolling={false}`, `panOnScroll={false}` |
| CONN-01 | Conexões 4 lados, qualquer direção | Handles em Top/Right/Bottom/Left + `ConnectionMode.Loose` + serializar `sourceHandle`/`targetHandle` |
| EDIT-02 | Label inline só com 1 nó selecionado | Guard em `node-frame.tsx` via `useStore` ou prop `canEditLabel` |
| EDGE-07 | Toolbar edge só em duplo-clique | Remover `hovered` trigger; `onEdgeDoubleClick` + estado `edgeToolbarId` |
</phase_requirements>

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Schema v2 + migração JSON | Domain puro (`src/lib/flowchart/`) | API read/write boundaries | Função pura testável; JSONB sem DDL |
| Undo/redo snapshot stack | Browser / Client (`EditorCanvas` + hook) | — | Estado efêmero de edição; não persiste histórico no servidor |
| Copy/paste clipboard | Browser / Client (hook + `window` events) | Domain (`remapPastedGraph`) | IDs remapeados é regra de domínio; captura teclado no client |
| Pan/zoom/scroll | Browser / Client (`<ReactFlow>` props + CSS) | — | Comportamento nativo RF; config-only |
| Conexões livres / handles | Browser / Client (`node-frame.tsx`, `canvas.tsx`) | Domain (serialização handles) | RF renderiza handles; persistência em `reactflow_json` |
| Guard label edit | Browser / Client (`node-frame.tsx`) | — | UX de seleção é client-side |
| Edge toolbar duplo-clique | Browser / Client (`editable-edge.tsx`, `canvas.tsx`) | — | Evento `onEdgeDoubleClick` do RF |
| Autosave / draft | Browser (`useFlowDraft`) | API (`/publish`, `/draft`) | Histórico local não altera contrato de persistência |
| Import apply migration | API + Domain | — | `upload-document/apply` chama `migrateReactFlowJson` antes de persistir |

## Project Constraints (from .cursor/rules/ e AGENTS.md)

- **Human-first:** editor sempre acessível; IA opt-in (`flowchart-asis.mdc`)
- **Sem React Flow Pro** — undo, copy/paste, helper lines via OSS/reimplementação (`REQUIREMENTS.md` Out of Scope)
- **`reactflow_json` canônico**; Mermaid derivado unidirecional (`reactFlowToMermaid`); sem ALTER TABLE para v2
- **Queries fluxograma** somente via `flowchart-queries.ts`
- **Stack locked:** Next.js 16 App Router, `@xyflow/react`, Vitest, TypeScript strict
- **Convenções:** kebab-case módulos, `"use client"` no editor, tipos em `@/types/flowchart.ts`, comentários UI em pt-BR
- **Auth:** rotas existentes com `requireAuth` — Fase 7 não adiciona endpoints novos
- **Zoom por scroll proibido** no milestone (`REQUIREMENTS.md` Out of Scope — conflita INTR-04)

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `@xyflow/react` | ^12.10.2 (registry: 12.11.1) [VERIFIED: npm registry] | Canvas, `ConnectionMode`, `useKeyPress`, `useStore`, `Handle`, `onEdgeDoubleClick` | Já integrado; API v12 usa `parentId` no runtime |
| `@xyflow/system` | transitivo | `ConnectionMode.Strict` / `Loose`, path utils | Exportado re-export de `@xyflow/react` |
| Vitest | ^3.2.4 | Testes unitários migração + clipboard + history utils | `npm test`; environment `node` |
| TypeScript 5 | strict | Tipos v2 | Projeto existente |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `sonner` | ^2.0.7 | Toast feedback undo/copy | Opcional UX |
| `lucide-react` | ^1.8.0 | Ícones undo/redo na toolbar | `toolbar.tsx` |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Hooks OSS snapshot (`useFlowHistory`) | React Flow Pro `useUndoRedo` | Pro fora de escopo; padrão Pro é referência de implementação |
| `ConnectionMode.Loose` | Handles source-only custom | Loose é API oficial para conexões reversas source↔source [CITED: reactflow.dev/api-reference/types/connection-mode] |
| Migrar só no client | Migrar só no server | Ambos — defesa em profundidade para imports/API diretas |
| jsdom para testes canvas | Testes manuais + pure functions | Vitest atual é `environment: "node"` sem jsdom — testar lógica pura primeiro |

**Installation:** Nenhum pacote novo nesta fase.

**Version verification:**
```bash
npm view @xyflow/react version   # 12.11.1
npm list @xyflow/react             # ^12.10.2 declarado
```

## Package Legitimacy Audit

> Fase não instala pacotes externos novos.

| Package | Registry | slopcheck | Disposition |
|---------|----------|-----------|-------------|
| _(nenhum novo)_ | — | slopcheck indisponível | N/A |

**Pacotes removidos [SLOP]:** none  
**Pacotes flagged [SUS]:** none

## Architecture Patterns

### System Architecture Diagram

```mermaid
flowchart TB
  subgraph Load["Carregamento"]
    DB[(reactflow_json JSONB)]
    MIG[migrateReactFlowJson]
    DB --> MIG
  end

  subgraph Editor["EditorCanvas"]
    RF[ReactFlow props]
    NS[useNodesState / useEdgesState]
    HIST[useFlowHistory]
    CLIP[useFlowClipboard]
    DRAFT[useFlowDraft debounce]
    MIG --> NS
    NS --> HIST
    NS --> CLIP
    NS --> DRAFT
    HIST --> NS
    CLIP --> NS
    RF --> NS
  end

  subgraph Persist["Persistência"]
    PUB[POST /publish]
    DRAFT --> PUB
    PUB --> DB
  end

  subgraph Import["Import apply"]
    G2RF[graphToReactFlow]
    APPLY[upload-document/apply]
    G2RF --> MIG --> APPLY --> DB
  end
```

### Recommended Project Structure

```
src/
├── types/flowchart.ts                              # MODIFICAR — v2 types, campos opcionais
├── lib/flowchart/
│   ├── migrate-reactflow-json.ts                   # NOVO — migrateReactFlowJson()
│   ├── migrate-reactflow-json.test.ts              # NOVO — fixtures v1 legado
│   ├── flow-history.ts                             # NOVO — snapshot push/undo/redo (puro)
│   ├── flow-clipboard.ts                           # NOVO — copy/paste + ID remap (puro)
│   └── flow-clipboard.test.ts                      # NOVO
├── hooks/
│   ├── use-flow-history.ts                         # NOVO — integra canvas + teclado
│   └── use-flow-clipboard.ts                       # NOVO — window events + isMouseInFlow
├── components/processes/flowchart/editor/
│   ├── canvas.tsx                                  # MODIFICAR — props RF, hooks, guards
│   ├── toolbar.tsx                                 # MODIFICAR — undo/redo buttons
│   ├── node-types/node-frame.tsx                   # MODIFICAR — 4-side handles, EDIT-02
│   ├── edge-types/editable-edge.tsx                # MODIFICAR — EDGE-07 duplo-clique
│   └── node-context-menu.tsx                       # MODIFICAR — RMB click vs drag
└── lib/db/flowchart-queries.ts                     # MODIFICAR — migrate on read (opcional)
```

### Pattern 1: Schema v2 + migração idempotente

**What:** Tipos estendidos com campos opcionais; migrador puro v1→v2 que nunca lança em JSON legado.  
**When to use:** Todo boundary de leitura/escrita de `reactflow_json`.  
**Example:**

```typescript
// src/lib/flowchart/migrate-reactflow-json.ts
import type { ReactFlowJson, ReactFlowNode, ReactFlowEdge } from "@/types";

const CURRENT_VERSION = 2 as const;

export function migrateReactFlowJson(input: unknown): ReactFlowJson {
  const raw =
    input && typeof input === "object"
      ? (input as Record<string, unknown>)
      : {};

  const nodes = Array.isArray(raw.nodes)
    ? raw.nodes.map(migrateNode)
    : [];
  const edges = Array.isArray(raw.edges)
    ? raw.edges.map(migrateEdge)
    : [];

  const viewport =
    raw.viewport &&
    typeof raw.viewport === "object" &&
    typeof (raw.viewport as { x?: unknown }).x === "number"
      ? (raw.viewport as ReactFlowJson["viewport"])
      : undefined;

  return { version: CURRENT_VERSION, nodes, edges, viewport };
}

function migrateNode(n: unknown): ReactFlowNode {
  const node = (n ?? {}) as ReactFlowNode & { parentId?: string };
  // v1 parentNode → normalizar; v2 parentId alias
  const parentNode = node.parentNode ?? node.parentId;
  return {
    ...node,
    parentNode,
    data: { ...node.data, label: node.data?.label ?? "" },
    // richtextContent: preservar se presente (Phase 11)
  };
}

function migrateEdge(e: unknown): ReactFlowEdge {
  const edge = (e ?? {}) as ReactFlowEdge;
  return {
    ...edge,
    type: edge.type ?? "smoothstep",
    data: edge.data ?? { source: "human", kind: "default" },
    // markerEnd, markerStart, controlPoints, edgePathMode: pass-through opcionais
  };
}
```

### Pattern 2: Histórico snapshot (substituto OSS do Pro `useUndoRedo`)

**What:** Pilhas `past[]` / `future[]` de `{ nodes, edges }` serializados; push em mudanças significativas (debounce 300ms ou `onNodeDragStop` / `onConnect` / delete).  
**When to use:** Qualquer mutação via `setNodes`/`setEdges` no canvas.  
**Example:**

```typescript
// src/lib/flowchart/flow-history.ts — funções puras
export interface FlowSnapshot {
  nodes: Node[];
  edges: Edge[];
}

export function pushSnapshot(
  past: FlowSnapshot[],
  snap: FlowSnapshot,
  max = 50
): FlowSnapshot[] {
  const next = [...past, snap];
  return next.length > max ? next.slice(-max) : next;
}

export function undo(
  past: FlowSnapshot[],
  future: FlowSnapshot[],
  current: FlowSnapshot
): { past: FlowSnapshot[]; future: FlowSnapshot[]; current: FlowSnapshot | null } {
  if (past.length === 0) return { past, future, current: null };
  const previous = past[past.length - 1];
  return {
    past: past.slice(0, -1),
    future: [current, ...future],
    current: previous,
  };
}
```

Integração canvas: flag `isApplyingHistoryRef` evita push durante undo/redo; `Ctrl+Z` / `Ctrl+Y` via `useKeyPress(['Meta+z', 'Control+z'])` e `Control+y` / `Meta+Shift+z`.

### Pattern 3: Copy/paste com remapeamento de IDs

**What:** Clipboard in-memory (`useRef`); copiar nós+edges selecionados; colar com offset (+40,+40) e mapa `oldId → newId`.  
**When to use:** `Ctrl+C` / `Ctrl+V` quando mouse sobre canvas (`onPaneMouseEnter` / ref wrapper).  
**Example:**

```typescript
// src/lib/flowchart/flow-clipboard.ts
export function remapPastedSelection(
  nodes: Node[],
  edges: Edge[],
  idFactory: () => string = () => `n-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
): { nodes: Node[]; edges: Edge[] } {
  const selectedIds = new Set(nodes.filter((n) => n.selected).map((n) => n.id));
  const idMap = new Map<string, string>();
  for (const id of selectedIds) idMap.set(id, idFactory());

  const pastedNodes = nodes
    .filter((n) => selectedIds.has(n.id))
    .map((n) => ({
      ...n,
      id: idMap.get(n.id)!,
      selected: true,
      position: { x: n.position.x + 40, y: n.position.y + 40 },
    }));

  const pastedEdges = edges
    .filter(
      (e) => selectedIds.has(e.source) && selectedIds.has(e.target)
    )
    .map((e) => ({
      ...e,
      id: `e-${idMap.get(e.source)}-${idMap.get(e.target)}-${Date.now()}`,
      source: idMap.get(e.source)!,
      target: idMap.get(e.target)!,
      selected: false,
    }));

  return { nodes: pastedNodes, edges: pastedEdges };
}
```

Usar listeners `window` (não `ReactFlow` onCopy) — ZoomPane não propaga eventos [CITED: github.com/xyflow/xyflow/issues/4961].

### Pattern 4: Pan RMB + scroll de página

**Config alvo no `<ReactFlow>`:**

```tsx
// canvas.tsx — substituir bloco atual (panOnDrag={[1]}, zoomOnScroll, preventScrolling)
<ReactFlow
  panOnDrag={[1, 2]}           // middle + RMB [CITED: reactflow.dev/api-reference/react-flow]
  selectionOnDrag              // LMB box-select no pane (0 não está em panOnDrag)
  zoomOnScroll={false}
  panOnScroll={false}
  preventScrolling={false}     // permite scroll da página [CITED: reactflow.dev/api-reference/react-flow]
  zoomOnPinch                  // touch — manter
  // remover panOnScrollSpeed, zoomActivationKeyCode se zoomOnScroll false
/>
```

**Context menu vs pan:** em `onPaneContextMenu` / `onNodeContextMenu` → `preventDefault()`; guardar `{x,y,kind}` em ref; em `mouseup` global, abrir menu só se `distance < 5px` e botão === 2.

**Cursor INTR-03:** wrapper `cursor-grab`; classe `is-panning` em `onMoveStart`/`onMoveEnd` do RF ou mousedown RMB/middle.

### Pattern 5: Conexões livres (CONN-01)

```tsx
import { ConnectionMode, Handle, Position } from "@xyflow/react";

// node-frame.tsx — substituir par Left/Right por 8 handles (4 lados × source+target)
const HANDLES = [
  { pos: Position.Top, type: "target" as const, id: "top-t" },
  { pos: Position.Top, type: "source" as const, id: "top-s" },
  // Right, Bottom, Left...
];

// canvas.tsx
<ReactFlow
  connectionMode={ConnectionMode.Loose}
  connectOnClick={false}       // drag-only — UX whiteboard
  // ...
/>
```

Serializar `sourceHandle` / `targetHandle` em `toFlowEdge` / `toRfEdges` (hoje omitidos).

### Pattern 6: EDGE-07 — toolbar edge só duplo-clique

Estado elevado em `canvas.tsx`:

```tsx
const [edgeToolbarId, setEdgeToolbarId] = useState<string | null>(null);

<ReactFlow
  onEdgeDoubleClick={(_, edge) => setEdgeToolbarId(edge.id)}
  onPaneClick={() => { setEdgeToolbarId(null); /* ... */ }}
/>
```

Passar `showToolbar={edgeToolbarId === id}` via `edge.data` ou context. Remover `hovered` + `onMouseEnter` de `editable-edge.tsx`.

### Pattern 7: EDIT-02 — guard de label inline

```tsx
// canvas.tsx — contagem de nós selecionados (excluir lane)
const selectedNodeCount = useStore(
  (s) => s.nodes.filter((n) => n.selected && n.type !== "lane").length
);

// node-frame.tsx
onDoubleClick={() => {
  if (selected && selectedNodeCount <= 1) setEditing(true);
}}
```

Propagar `selectedNodeCount` via React context leve ou `data.__selectedNodeCount` atualizado no canvas.

### Anti-Patterns to Avoid

- **Persistir pilha undo no PostgreSQL** — histórico é efêmero; só `reactflow_json` atual
- **Usar `version: 2` literal que quebra v1** — union `1 | 2` + migrador na leitura
- **Copy/paste só nós sem edges internas** — HIST-01 exige edges entre seleção
- **Toolbar edge no hover** — viola EDGE-07 e Out of Scope do milestone
- **Zoom on scroll “com Ctrl”** — milestone proíbe zoom por scroll (`REQUIREMENTS.md`)
- **Push snapshot a cada `onNodesChange` frame** — estoura memória durante drag; debounce ou push em dragStop

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Pan/zoom viewport | Custom transform math | Props RF `panOnDrag`, `Controls`, `fitView` | Edge cases touch/pinch/inertia |
| Connection line preview | SVG manual durante drag | RF built-in + `connectionMode` | Handle hit-testing complexo |
| Edge path rendering | SVG path from scratch | `BaseEdge` + `getBezierPath` etc. | Já em `editable-edge.tsx` |
| Undo/redo Pro hook | — | Snapshot stack próprio (`useFlowHistory`) | Pro fora de escopo; RF não exporta OSS |
| Copy/paste Pro hook | — | `useFlowClipboard` + `remapPastedSelection` | Idem |
| JSON schema validation ad-hoc | Zod full graph | Migrador tolerante + tipos TS | Legado heterogêneo no JSONB |

**Key insight:** React Flow resolve interação de viewport e conexões; Orchestra só configura props e serializa. Histórico/clipboard são **únicos** gaps OSS vs Pro.

## Phase-Specific Recommendations (caminhos concretos)

### 1. Schema v2 (SCHM-01/02)

| Arquivo | Ação |
|---------|------|
| `src/types/flowchart.ts` | `version: 1 \| 2`; campos opcionais `markerEnd?`, `markerStart?`, `controlPoints?`, `edgePathMode?` em edge; `richtextContent?`, `parentId?` em node (manter `parentNode` alias v1); tipos `EdgeMarkerConfig`, `EdgePathMode` |
| `src/lib/flowchart/migrate-reactflow-json.ts` | **Criar** — export `migrateReactFlowJson`, `CURRENT_REACTFLOW_JSON_VERSION = 2` |
| `src/lib/db/flowchart-queries.ts` | Migrar `reactflow_json` em `getCurrentFlowchart` antes de retornar |
| `src/components/processes/flowchart/editor/canvas.tsx` | `migrateReactFlowJson(initial)` no mount; `version: 2` em `currentJson` |
| `src/components/processes/flowchart/editor/index.tsx` | `EMPTY_FLOW_JSON` → version 2 |
| `src/app/api/processes/[id]/flowchart/start-blank/route.ts` | EMPTY → v2 |
| `src/lib/import/normalize/graph-to-reactflow.ts` | Emitir `version: 2` (ou migrar saída) |
| `src/app/api/processes/[id]/flowchart/upload-document/apply/route.ts` | Migrar antes de `appendFlowchartVersion` |
| `src/hooks/use-flow-draft.ts` | Migrar JSON ao `restoreLocalDraft` |
| `src/lib/flowchart/swimlane-layout.ts` | Preservar `version` ao rebuild swimlane |

### 2. Undo/redo (HIST-02)

| Arquivo | Ação |
|---------|------|
| `src/lib/flowchart/flow-history.ts` | Funções puras push/undo/redo/canUndo/canRedo |
| `src/hooks/use-flow-history.ts` | Integrar com `setNodes`/`setEdges`; expor `undo`, `redo`, `canUndo`, `canRedo` |
| `src/components/processes/flowchart/editor/canvas.tsx` | Chamar hook; wrap `setNodes`/`setEdges` mutações ou push em handlers |
| `src/components/processes/flowchart/editor/toolbar.tsx` | Botões Undo/Redo (`Undo2`, `Redo2` lucide); disabled quando stack vazia |

### 3. Copy/paste (HIST-01)

| Arquivo | Ação |
|---------|------|
| `src/lib/flowchart/flow-clipboard.ts` | `remapPastedSelection`, tipos clipboard |
| `src/hooks/use-flow-clipboard.ts` | `window` copy/paste + `isMouseInFlow` via wrapper ref |
| `src/components/processes/flowchart/editor/canvas.tsx` | Instanciar hook; merge pasted nodes into graph |

### 4. Pan/scroll (INTR-02/03/04)

| Arquivo | Ação |
|---------|------|
| `src/components/processes/flowchart/editor/canvas.tsx` | Props RF listadas acima; remover `overscrollBehavior: "contain"` se bloquear scroll página |
| `src/components/processes/flowchart/editor/node-context-menu.tsx` | Click-vs-drag threshold para RMB |
| `src/app/globals.css` ou wrapper inline | `.is-panning { cursor: grabbing !important; }` |

### 5. Conexões livres (CONN-01)

| Arquivo | Ação |
|---------|------|
| `src/components/processes/flowchart/editor/node-types/node-frame.tsx` | 8 handles (4 posições × source/target) com `id` estável |
| `src/components/processes/flowchart/editor/canvas.tsx` | `connectionMode={ConnectionMode.Loose}` |
| `src/components/processes/flowchart/editor/canvas.tsx` | `toRfEdges`/`toFlowEdge` pass-through `sourceHandle`, `targetHandle` |

### 6. EDIT-02 + EDGE-07

| Arquivo | Ação |
|---------|------|
| `src/components/processes/flowchart/editor/node-types/node-frame.tsx` | Guard duplo-clique label |
| `src/components/processes/flowchart/editor/edge-types/editable-edge.tsx` | Remover hover toolbar; receber `toolbarOpen` prop |
| `src/components/processes/flowchart/editor/canvas.tsx` | `onEdgeDoubleClick`, estado `edgeToolbarId` |

## Common Pitfalls

### Pitfall 1: Pan RMB sobre nó não move viewport
**What goes wrong:** Usuário arrasta RMB em cima de nó e nada acontece; menu contexto aparece.  
**Why it happens:** Classe `nopan` em nós draggable (#4324).  
**How to avoid:** Testar early; middle-button pan funciona sobre nós; considerar `className="nopan"` removido apenas durante RMB via estado global (arriscado) ou aceitar pan RMB só no pane + documentar.  
**Warning signs:** QA report "pan funciona no fundo mas não no nó".

### Pitfall 2: Undo durante autosave grava estado intermediário
**What goes wrong:** Draft local marca dirty a cada frame de undo.  
**Why it happens:** `currentJson` muda → `useFlowDraft` debounce.  
**How to avoid:** Comportamento **correto** — undo é edição; garantir que undo não dispara loop infinito com history push.  
**Warning signs:** Pilha undo cresce ao desfazer.

### Pitfall 3: Copy/paste cola múltiplas vezes
**What goes wrong:** 5 nós colados de uma vez (#4986).  
**Why it happens:** Listeners duplicados ou `onNodesChange` re-entrante.  
**How to avoid:** Single `window` listener; guard `event.repeat`; `preventDefault` once.  
**Warning signs:** Vitest E2E manual reproduz duplicatas.

### Pitfall 4: Migração quebra fluxogramas legados
**What goes wrong:** Canvas branco ou crash em `node.data.label`.  
**Why it happens:** Assumir campos obrigatórios presentes.  
**How to avoid:** Defaults defensivos; fixture de produção em teste; nunca `throw` no migrador.  
**Warning signs:** Testes v1 fixtures falham.

### Pitfall 5: `toFlowEdge` descarta campos v2
**What goes wrong:** Markers/handles salvos somem após refresh.  
**Why it happens:** Serialização incompleta em `canvas.tsx`.  
**How to avoid:** Extrair `reactflow-serialization.ts` com round-trip test.  
**Warning signs:** Phase 9 SCHM-03 bloqueada.

### Pitfall 6: Label edit abre em multi-select
**What goes wrong:** Duplo-clique com 3 nós selecionados entra em edição.  
**Why it happens:** `onDoubleClick` sem guard.  
**How to avoid:** EDIT-02 guard + teste unitário da condição.

## Code Examples

### React Flow props — pan/scroll (oficial)

```tsx
// Source: https://reactflow.dev/api-reference/react-flow (Viewport / Interaction props)
<ReactFlow
  panOnDrag={[1, 2]}
  selectionOnDrag
  zoomOnScroll={false}
  panOnScroll={false}
  preventScrolling={false}
  connectionMode={ConnectionMode.Loose}
/>
```

### ConnectionMode Loose (oficial)

```tsx
// Source: https://reactflow.dev/api-reference/types/connection-mode
import { ConnectionMode } from "@xyflow/react";

<ReactFlow connectionMode={ConnectionMode.Loose} />
// Loose: conexões entre handles de tipos diferentes, incluindo source-to-source
```

### useKeyPress para atalhos (export OSS)

```tsx
// Source: @xyflow/react/dist/esm/index.d.ts — useKeyPress exportado
import { useKeyPress } from "@xyflow/react";

const undoPressed = useKeyPress(["Meta+z", "Control+z"]);
const redoPressed = useKeyPress(["Meta+Shift+z", "Control+y"]);
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `reactflow` v11 package | `@xyflow/react` v12 | v12 release | `parentNode` → `parentId` runtime (já mapeado em `toRfNodes`) |
| `panOnDrag={true}` (LMB pan) | `panOnDrag={[1,2]}` + `selectionOnDrag` | Orchestra v2 | LMB livre para box-select |
| Scroll zoom no canvas | Scroll = página | INTR-04 milestone | `preventScrolling={false}` |
| Edge toolbar on hover | Duplo-clique only | EDGE-07 | Menos ruído visual |
| `version: 1` literal type | Union + migrador | Phase 7 | Forward compat Phases 8–11 |

**Deprecated/outdated:**
- React Flow Pro examples como dependência runtime — referência only
- `zoomActivationKeyCode` com scroll zoom — remover quando `zoomOnScroll={false}`

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Pan RMB sobre **pane** satisfaz INTR-02 mesmo se falhar sobre nós | Pan RMB | UX inferior vs Obsidian — pode exigir spike custom |
| A2 | `ConnectionMode.Loose` cobre "reverso" exigido por CONN-01 | Conexões | Pode faltar target-to-target — verificar com QA |
| A3 | Snapshot undo max 50 entradas suficiente | Histórico | Fluxos grandes com edições massivas — tunable |
| A4 | Middle-button continua pan+zoom não conflita INTR-04 | Scroll | INTR-04 diz "zoom/pan" — zoom via Controls/pinch only |

## Open Questions (RESOLVED)

1. **Pan RMB iniciado sobre nó draggable** — RESOLVED
   - What we know: issue #4324 aberta; middle funciona (#5715)
   - Decision: spike manual em 07-03; documentar limitação no SUMMARY se persistir; pan no pane satisfaz INTR-02 mínimo

2. **Persistir v2 no primeiro load read-only ou só após edição?** — RESOLVED
   - Decision: migrar on read (memória); persistir v2 na primeira mutação/publicação (07-01 Task 3)

3. **Ctrl+Y vs Ctrl+Shift+Z para redo** — RESOLVED
   - Decision: suportar ambos em useFlowHistory (07-02 Task 2)

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | Vitest, Next | ✓ | v23.8.0 | — |
| `@xyflow/react` | Editor | ✓ | ^12.10.2 (12.11.1 registry) | — |
| Vitest | Unit tests | ✓ | ^3.2.4 | — |
| jsdom | Component tests | ✗ | — | Testar lógica pura + verificação manual |
| PostgreSQL | Persist JSONB | ✓ (dev) | — | Testes unitários sem DB |
| slopcheck | Package audit | ✗ | — | Sem pacotes novos |

**Missing dependencies with no fallback:**
- none (fase code-only)

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | Vitest ^3.2.4 |
| Config file | `vitest.config.ts` |
| Quick run command | `npm test -- src/lib/flowchart/migrate-reactflow-json.test.ts` |
| Full suite command | `npm test` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| SCHM-01 | Tipos v2 aceitam campos opcionais | unit (compile) | `npm test` | ❌ Wave 0 |
| SCHM-02 | v1 legado → v2 sem throw | unit | `npm test -- migrate-reactflow-json.test.ts` | ❌ Wave 0 |
| SCHM-02 | nodes/edges vazios ou malformados | unit | idem | ❌ Wave 0 |
| HIST-01 | Remap IDs paste | unit | `npm test -- flow-clipboard.test.ts` | ❌ Wave 0 |
| HIST-01 | Edges internas copiadas | unit | idem | ❌ Wave 0 |
| HIST-02 | push/undo/redo stacks | unit | `npm test -- flow-history.test.ts` | ❌ Wave 0 |
| INTR-02/03/04 | Pan RMB + scroll página | manual | Checklist `/gsd-verify-work` | — |
| CONN-01 | Loose + 4 handles | manual + unit serialize | handles em `toFlowEdge` test | ❌ Wave 0 |
| EDIT-02 | Guard multi-select | unit | `flow-edit-guard.test.ts` (condição pura) | ❌ Wave 0 |
| EDGE-07 | Toolbar só double-click | manual | Checklist verify | — |

### Sampling Rate

- **Per task commit:** `npm test -- src/lib/flowchart/migrate-reactflow-json.test.ts src/lib/flowchart/flow-clipboard.test.ts src/lib/flowchart/flow-history.test.ts`
- **Per wave merge:** `npm test`
- **Phase gate:** Full suite green + checklist manual pan/scroll/edge toolbar

### Wave 0 Gaps

- [ ] `src/lib/flowchart/migrate-reactflow-json.ts` + `.test.ts` — fixtures v1 reais de `semantic-diff.test.ts`
- [ ] `src/lib/flowchart/flow-history.ts` + `.test.ts`
- [ ] `src/lib/flowchart/flow-clipboard.ts` + `.test.ts`
- [ ] Atualizar fixtures existentes `version: 1` → aceitar ambos até migração completa
- [ ] (Opcional) `happy-dom` + vitest environment jsdom — **não obrigatório** se lógica ficar em módulos puros

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | Sem mudança auth |
| V3 Session Management | no | — |
| V4 Access Control | no | Rotas existentes |
| V5 Input Validation | yes | `migrateReactFlowJson` tolerante; API já valida body |
| V6 Cryptography | no | — |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| JSON malicioso oversized em `reactflow_json` | DoS | Limites existentes de payload; migrador O(n) sem eval |
| Clipboard exfiltration | Information | Clipboard in-memory only; sem `navigator.clipboard` write de grafo completo |
| XSS via `richtextContent` futuro | Tampering | Phase 11 — sanitizar; Phase 7 só tipar campo |

## Sources

### Primary (HIGH confidence)
- [reactflow.dev/api-reference/react-flow](https://reactflow.dev/api-reference/react-flow) — `panOnDrag`, `preventScrolling`, `zoomOnScroll`, `connectionMode`
- [reactflow.dev/api-reference/types/connection-mode](https://reactflow.dev/api-reference/types/connection-mode) — Strict vs Loose
- `@xyflow/react` ^12.10.2 instalado — `component-props.d.ts`, exports `useKeyPress`, `ConnectionMode`
- Codebase audit — `canvas.tsx`, `node-frame.tsx`, `editable-edge.tsx`, `flowchart.ts`

### Secondary (MEDIUM confidence)
- [reactflow.dev/examples/interaction/undo-redo](https://reactflow.dev/examples/interaction/undo-redo) — padrão Pro (referência)
- [github.com/xyflow/xyflow/issues/4324](https://github.com/xyflow/xyflow/issues/4324) — pan RMB sobre nós
- [github.com/xyflow/xyflow/issues/4961](https://github.com/xyflow/xyflow/issues/4961) — copy/paste window listeners
- [github.com/xyflow/xyflow/issues/5715](https://github.com/xyflow/xyflow/issues/5715) — índices botão mouse em `panOnDrag`

### Tertiary (LOW confidence)
- Comportamento exacto pan RMB sobre nós em 12.11.1 — requer validação manual (A1)

## Metadata

**Confidence breakdown:**
- Standard stack: **HIGH** — pacote instalado + docs oficiais
- Architecture: **HIGH** — codebase mapeado; entry points identificados
- Pitfalls: **MEDIUM** — pan RMB sobre nós incerto

**Research date:** 2026-06-23  
**Valid until:** 2026-07-23 (30 dias — API RF estável)

## RESEARCH COMPLETE

**Phase:** 7 — Fundação do Editor Interativo  
**Confidence:** HIGH (MEDIUM em pan RMB sobre nós)

### Key Findings
- Schema v2 é JSON-only: `migrateReactFlowJson()` centralizado + tipos opcionais; zero SQL
- Undo/redo e copy/paste são exemplos **Pro** — implementar hooks OSS snapshot + window events
- Canvas atual captura scroll (`preventScrolling` + `zoomOnScroll`) — inverter para INTR-04
- `panOnDrag={[1,2]}` + supressão context menu resolve INTR-02; limitação pan-on-node documentada
- `ConnectionMode.Loose` + 8 handles + serializar `sourceHandle`/`targetHandle` entrega CONN-01
- EDGE-07 e EDIT-02 são mudanças localizadas em `editable-edge.tsx` e `node-frame.tsx`

### File Created
`.planning/phases/07-funda-o-do-editor-interativo/07-RESEARCH.md`

### Confidence Assessment

| Area | Level | Reason |
|------|-------|--------|
| Standard Stack | HIGH | @xyflow/react verificado npm + docs |
| Architecture | HIGH | Entry points e arquivos mapeados |
| Pitfalls | MEDIUM | Pan RMB on-node aberto no upstream |

### Open Questions
- Pan RMB drag iniciado sobre nó draggable — validar manualmente; fallback se #4324 persistir

### Ready for Planning
Research completa. Planner pode criar PLAN.md para Phase 7.
