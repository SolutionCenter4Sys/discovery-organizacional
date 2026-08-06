# Phase 7: Fundação do Editor Interativo — Pattern Map

**Mapped:** 2026-06-23  
**Files analyzed:** 21 new/modified  
**Analogs found:** 19 / 21

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `src/types/flowchart.ts` | model | transform | `src/types/flowchart.ts` (self) | exact |
| `src/lib/flowchart/migrate-reactflow-json.ts` | utility | transform | `semantic-diff.ts` + `mark-ai-reviewed.ts` | exact |
| `src/lib/flowchart/migrate-reactflow-json.test.ts` | test | batch | `semantic-diff.test.ts` + `mark-ai-reviewed.test.ts` | exact |
| `src/lib/flowchart/flow-history.ts` | utility | transform | `mark-ai-reviewed.ts` (pure stack ops) | role-match |
| `src/lib/flowchart/flow-history.test.ts` | test | batch | `mark-ai-reviewed.test.ts` | exact |
| `src/lib/flowchart/flow-clipboard.ts` | utility | transform | `canvas.tsx` `duplicateNode` | partial |
| `src/lib/flowchart/flow-clipboard.test.ts` | test | batch | `semantic-diff.test.ts` | role-match |
| `src/hooks/use-flow-history.ts` | hook | event-driven | `use-flow-draft.ts` + `use-flow-autosave.ts` | exact |
| `src/hooks/use-flow-clipboard.ts` | hook | event-driven | `use-flow-draft.ts` (window listeners) | role-match |
| `src/components/.../editor/canvas.tsx` | component | event-driven | `canvas.tsx` (self) | exact |
| `src/components/.../editor/toolbar.tsx` | component | request-response | `toolbar.tsx` (self) | exact |
| `src/components/.../editor/node-types/node-frame.tsx` | component | event-driven | `node-frame.tsx` (self) | exact |
| `src/components/.../editor/edge-types/editable-edge.tsx` | component | event-driven | `editable-edge.tsx` (self) | exact |
| `src/components/.../editor/node-context-menu.tsx` | component | event-driven | `node-context-menu.tsx` + `canvas.tsx` handlers | exact |
| `src/lib/db/flowchart-queries.ts` | model | CRUD | `flowchart-queries.ts` `toProcessFlowchart` | exact |
| `src/components/.../editor/index.tsx` | component | transform | `editor/index.tsx` `EMPTY_FLOW_JSON` | exact |
| `src/app/api/.../start-blank/route.ts` | route | CRUD | `start-blank/route.ts` `EMPTY_REACTFLOW_JSON` | exact |
| `src/lib/import/normalize/graph-to-reactflow.ts` | utility | transform | `graph-to-reactflow.ts` (self) | exact |
| `src/app/api/.../upload-document/apply/route.ts` | route | transform | `upload-document/apply/route.test.ts` + import apply | role-match |
| `src/hooks/use-flow-draft.ts` | hook | event-driven | `use-flow-draft.ts` (self) | exact |
| `src/lib/flowchart/swimlane-layout.ts` | utility | transform | `swimlane-layout.ts` (preservar `version`) | partial |
| `src/app/globals.css` | config | — | `globals.css` `.is-middle-panning` | exact |

## Pattern Assignments

### `src/lib/flowchart/migrate-reactflow-json.ts` (utility, transform)

**Analog:** `src/lib/flowchart/semantic-diff.ts` + `src/lib/flowchart/mark-ai-reviewed.ts`

**Imports pattern** (semantic-diff lines 1–2):

```typescript
import type { ReactFlowEdge, ReactFlowJson, ReactFlowNode } from "@/types/flowchart";
```

**Pure transform — map nodes/edges sem mutar input** (mark-ai-reviewed lines 11–22):

```typescript
export function markAllAiGeneratedReviewed(json: ReactFlowJson): ReactFlowJson {
  return {
    ...json,
    nodes: json.nodes.map((n) => ({
      ...n,
      data: { ...n.data, source: promoteSource(n.data.source) },
    })),
    edges: json.edges.map((e) => ({
      ...e,
      data: { ...e.data, source: promoteSource(e.data.source) },
    })),
  };
}
```

**Defensive normalization — tolerante a campos ausentes** (semantic-diff lines 37–62):

```typescript
export function normalizeFlowJsonForCompare(json: ReactFlowJson): ReactFlowJson {
  const nodes = json.nodes.map((node) => {
    const base: ReactFlowNode = {
      id: node.id,
      type: node.type,
      position: { x: node.position.x, y: node.position.y },
      data: { ...node.data },
    };
    if (node.parentNode) base.parentNode = node.parentNode;
    // ...
    return base;
  });
  const edges = json.edges.map((edge) => ({
    id: edge.id,
    source: edge.source,
    target: edge.target,
    type: edge.type,
    label: edge.label,
    data: { ...edge.data },
    ...(edge.animated !== undefined ? { animated: edge.animated } : {}),
  }));
  return { version: json.version, nodes, edges };
}
```

**Regras do migrador Phase 7:**
- Exportar `CURRENT_REACTFLOW_JSON_VERSION = 2` e `migrateReactFlowJson(input: unknown): ReactFlowJson`
- Nunca `throw` — espelhar tolerância de `normalizeFlowJsonForCompare`
- Defaults em `migrateNode`: `data.label ?? ""`, `type ?? "action"`, alias `parentNode ?? parentId`
- Defaults em `migrateEdge`: `type ?? "smoothstep"`, `data ?? { source: "human", kind: "default" }`
- Pass-through opcional: `markerEnd`, `markerStart`, `controlPoints`, `edgePathMode`, `richtextContent`

---

### `src/lib/flowchart/migrate-reactflow-json.test.ts` (test, batch)

**Analog:** `src/lib/flowchart/semantic-diff.test.ts` + `mark-ai-reviewed.test.ts`

**Fixture helpers** (semantic-diff.test lines 1–26):

```typescript
import { describe, expect, it } from "vitest";
import type { ReactFlowJson, ReactFlowNode } from "@/types/flowchart";

function node(
  id: string,
  label: string,
  x = 0,
  y = 0,
  source: "human" | "ai-generated" | "ai-reviewed" = "human",
  extra?: Partial<ReactFlowNode>
): ReactFlowNode {
  return {
    id,
    type: "action",
    position: { x, y },
    data: { label, source },
    ...extra,
  };
}

const base: ReactFlowJson = {
  version: 1,
  nodes: [node("n1", "Etapa", 0, 0)],
  edges: [],
};
```

**Casos obrigatórios:** v1 legado → `version: 2`; `{}` / `null` → grafo vazio; nodes/edges malformados; fixture real de `semantic-diff.test.ts`; idempotência (`migrate(migrate(x)) === migrate(x)`)

---

### `src/lib/flowchart/flow-history.ts` (utility, transform)

**Analog:** `src/lib/flowchart/mark-ai-reviewed.ts` (funções puras imutáveis)

**Core pattern — retorno imutável com spread** (mark-ai-reviewed lines 25–36):

```typescript
export function markNodeReviewed(
  json: ReactFlowJson,
  nodeId: string
): ReactFlowJson {
  return {
    ...json,
    nodes: json.nodes.map((n) =>
      n.id === nodeId
        ? { ...n, data: { ...n.data, source: promoteSource(n.data.source) } }
        : n
    ),
  };
}
```

**Implementar:** `FlowSnapshot`, `pushSnapshot(past, snap, max=50)`, `undo`, `redo`, `canUndo`, `canRedo` — sem dependência de React ou `@xyflow/react` nos tipos (usar tipos mínimos `{ id, ... }` ou importar de `@/types`)

---

### `src/lib/flowchart/flow-clipboard.ts` (utility, transform)

**Analog:** `canvas.tsx` `duplicateNode` (lines 504–519)

**ID remap + offset +40** (canvas.tsx):

```typescript
const duplicateNode = useCallback(
  (nodeId: string) => {
    setNodes((nds) => {
      const original = nds.find((n) => n.id === nodeId);
      if (!original) return nds;
      const newId = `n-${Date.now()}`;
      const cloned: Node = {
        ...original,
        id: newId,
        selected: false,
        position: {
          x: original.position.x + 40,
          y: original.position.y + 40,
        },
      };
      return [...nds, cloned];
    });
  },
  [setNodes]
);
```

**Extrair para puro:** `remapPastedSelection(nodes, edges, idFactory?)` — copiar só nós `selected` + edges internas; gerar IDs `e-{source}-{target}-{ts}`; retornar `{ nodes, edges }` sem side effects

---

### `src/hooks/use-flow-history.ts` (hook, event-driven)

**Analog:** `src/hooks/use-flow-draft.ts` + `src/hooks/use-flow-autosave.ts`

**Options/Result interface** (use-flow-draft lines 19–42):

```typescript
interface Options {
  processId: string;
  json: ReactFlowJson | null;
  baselineJson: ReactFlowJson | null;
  debounceMs?: number;
  enabled?: boolean;
}

interface Result {
  isDirty: boolean;
  status: DraftStatus;
  // ...
}
```

**Debounce + ref guard** (use-flow-autosave lines 57–62, 125–141):

```typescript
const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
const lastJsonRef = useRef<string | null>(null);
const pendingRef = useRef<ReactFlowJson | null>(null);

useEffect(() => {
  if (!enabled || !json) return;
  const serialized = JSON.stringify(json);
  if (serialized === lastJsonRef.current) return;
  lastJsonRef.current = serialized;
  pendingRef.current = json;
  if (timerRef.current) clearTimeout(timerRef.current);
  timerRef.current = setTimeout(() => {
    const next = pendingRef.current;
    if (next) void persist(next);
  }, debounceMs);
  return () => {
    if (timerRef.current) clearTimeout(timerRef.current);
  };
}, [json, enabled, debounceMs, persist]);
```

**Integração Phase 7:**
- `"use client"` no topo; import `useKeyPress` de `@xyflow/react`
- `isApplyingHistoryRef` — skip push durante undo/redo
- Push snapshot em `onNodeDragStop`, `onConnect`, delete — **não** a cada `onNodesChange` frame
- Debounce ~300ms para mutações em batch
- Expor `{ undo, redo, canUndo, canRedo, pushSnapshot }`
- Atalhos: `useKeyPress(['Meta+z', 'Control+z'])` e redo `Control+y` / `Meta+Shift+z`

---

### `src/hooks/use-flow-clipboard.ts` (hook, event-driven)

**Analog:** `src/hooks/use-flow-draft.ts` (window listeners)

**Beforeunload listener pattern** (use-flow-draft lines 113–123):

```typescript
useEffect(() => {
  if (!isDirty) return;
  const handler = (e: BeforeUnloadEvent) => {
    e.preventDefault();
    e.returnValue = "Alterações não publicadas serão perdidas.";
  };
  window.addEventListener("beforeunload", handler);
  return () => window.removeEventListener("beforeunload", handler);
}, [isDirty]);
```

**Phase 7:** substituir por `copy`/`paste` listeners; guard `event.repeat`; `preventDefault()` once; `isMouseInFlowRef` via `onPaneMouseEnter`/`onPaneMouseLeave` no wrapper do canvas; clipboard in-memory (`useRef`), não `navigator.clipboard`

---

### `src/components/processes/flowchart/editor/canvas.tsx` (component, event-driven)

**Analog:** `canvas.tsx` (estado atual — modificar in-place)

**Pan/zoom config atual** (lines 788–807, 838–882):

```typescript
/**
 * Impede o auto-scroll nativo do navegador (cursor de bússola) ao
 * pressionar o botão do meio do mouse, e adiciona feedback visual de
 * pan. O React Flow continua recebendo o evento e faz o pan via
 * `panOnDrag={[1]}` (Feature G).
 */
const handleWrapperMouseDown = useCallback(
  (event: ReactMouseEvent<HTMLDivElement>) => {
    if (event.button !== 1) return;
    event.preventDefault();
    const wrapper = wrapperRef.current;
    if (wrapper) wrapper.classList.add("is-middle-panning");
    function release() {
      if (wrapper) wrapper.classList.remove("is-middle-panning");
      window.removeEventListener("mouseup", release);
    }
    window.addEventListener("mouseup", release);
  },
  []
);

// wrapper: cursor-grab, overscrollBehavior: "contain"
<ReactFlow
  panOnDrag={[1]}
  selectionOnDrag
  panOnScroll
  panOnScrollSpeed={0.8}
  zoomOnScroll
  zoomActivationKeyCode={["Control", "Meta"]}
  preventScrolling
  selectionMode={SelectionMode.Partial}
/>
```

**Alvo Phase 7 (INTR-02/03/04 + CONN-01):**

```tsx
panOnDrag={[1, 2]}
selectionOnDrag
zoomOnScroll={false}
panOnScroll={false}
preventScrolling={false}
connectionMode={ConnectionMode.Loose}
connectOnClick={false}
onEdgeDoubleClick={(_, edge) => setEdgeToolbarId(edge.id)}
```

- Estender `handleWrapperMouseDown` para RMB (`button === 2`) → classe `is-panning` (ou reutilizar `is-middle-panning`)
- Remover `overscrollBehavior: "contain"` se bloquear scroll da página
- Context menu click-vs-drag: ref `{x,y,button}` no mousedown; abrir menu só se `distance < 5px` no mouseup (alterar handlers lines 740–769)
- `migrateReactFlowJson(initial)` no mount; `currentJson.version: 2` após migração (line 277 hoje `version: 1`)
- Integrar `useFlowHistory`, `useFlowClipboard`; passar `edgeToolbarId` via `setEdges` data ou context

**Serialização handles v2** (lines 991–1049 — hoje omitidos):

```typescript
function toRfEdges(src: ReactFlowEdge[]): Edge[] {
  return src.map((e) => ({
    id: e.id,
    source: e.source,
    target: e.target,
    // ADICIONAR: sourceHandle, targetHandle pass-through
    type: e.type,
    // ...
  }));
}

function toFlowEdge(e: Edge): ReactFlowEdge {
  return {
    id: e.id,
    source: e.source,
    target: e.target,
    // ADICIONAR: sourceHandle, targetHandle de e
    type: (e.type ?? "smoothstep") as ReactFlowEdgeType,
    // ...
  };
}
```

**applyWorkingTreeJson** (lines 240–246) — reusar para aplicar snapshot undo:

```typescript
const applyWorkingTreeJson = useCallback(
  (json: ReactFlowJson) => {
    const pure = stripLanes(json);
    setNodes(toRfNodes(pure.nodes, commentsCountByNode));
    setEdges(toRfEdges(pure.edges));
  },
  [commentsCountByNode, setNodes, setEdges]
);
```

---

### `src/components/processes/flowchart/editor/node-types/node-frame.tsx` (component, event-driven)

**Analog:** `node-frame.tsx` (handles L/R atuais + inline edit)

**Handles atuais — Left target / Right source** (lines 534–546):

```typescript
{showHandles && (
  <>
    <Handle
      type="target"
      position={Position.Left}
      style={{ background: "rgb(var(--c-primary))" }}
    />
    <Handle
      type="source"
      position={Position.Right}
      style={{ background: "rgb(var(--c-accent))" }}
    />
  </>
)}
```

**Inline edit sem guard** (line 423):

```typescript
onDoubleClick={() => setEditing(true)}
```

**Phase 7 CONN-01:** 8 handles com `id` estável (`top-t`, `top-s`, `right-t`, …) em Top/Right/Bottom/Left × source/target

**Phase 7 EDIT-02:** guard `selected && selectedNodeCount <= 1` — receber `canEditLabel` prop ou `data.__selectedNodeCount` do canvas via `useStore`:

```typescript
const selectedNodeCount = useStore(
  (s) => s.nodes.filter((n) => n.selected && n.type !== "lane").length
);
// node-frame:
onDoubleClick={() => {
  if (selected && selectedNodeCount <= 1) setEditing(true);
}}
```

**Commit label pattern** (lines 207–226) — manter ao editar via undo/redo

---

### `src/components/processes/flowchart/editor/edge-types/editable-edge.tsx` (component, event-driven)

**Analog:** `editable-edge.tsx` (hover toolbar atual)

**Hover toolbar pattern atual** (lines 62–63, 93, 137–138, 195–241):

```typescript
const [hovered, setHovered] = useState(false);
const showToolbar = (hovered || selected) && !editing;

<div
  onMouseEnter={() => setHovered(true)}
  onMouseLeave={() => setHovered(false)}
  className="nodrag nopan"
>
  {showToolbar && actions && (
    <div
      className="mt-1 flex items-center gap-0.5 rounded-md border border-white/10 bg-foursys-surface/95 px-1 py-0.5 shadow-md"
      data-testid={`edge-toolbar-${id}`}
    >
      <ToolbarButton title="Editar label" onClick={() => setEditing(true)}>
        <TypeIcon className="h-3 w-3" />
      </ToolbarButton>
      {/* ... */}
    </div>
  )}
</div>
```

**Phase 7 EDGE-07:**
- Remover `hovered` state e `onMouseEnter`/`onMouseLeave`
- Receber `toolbarOpen: boolean` via `data.__toolbarOpen` (canvas seta via `edgeToolbarId === id`)
- `showToolbar = toolbarOpen && !editing` — **não** incluir `selected`
- Manter `ToolbarButton` + `onMouseDown stopPropagation` (lines 315–323)
- Label inline via duplo-clique no label permanece

---

### `src/components/processes/flowchart/editor/toolbar.tsx` (component, request-response)

**Analog:** `toolbar.tsx` (botões disabled + ícones lucide)

**Button disabled pattern** (lines 87–121):

```typescript
<Button
  type="button"
  variant="outline"
  size="sm"
  className="w-full justify-start text-xs h-8"
  onClick={onDeleteSelection}
  disabled={busy}
>
  <Trash2 className="h-3.5 w-3.5 mr-1" />
  Excluir seleção
</Button>
```

**Phase 7:** nova seção ou botões no topo com `Undo2`/`Redo2`; props `onUndo`, `onRedo`, `canUndo`, `canRedo`; `disabled={!canUndo || busy}`

---

### `src/components/processes/flowchart/editor/node-context-menu.tsx` (component, event-driven)

**Analog:** `canvas.tsx` context handlers (lines 740–771) + menu close pattern

**Context menu imediato hoje** (canvas lines 740–769):

```typescript
const handleNodeContextMenu = useCallback(
  (event: ReactMouseEvent, node: Node) => {
    event.preventDefault();
    if (node.type === "lane") return;
    setContextMenu({
      kind: "node",
      x: event.clientX,
      y: event.clientY,
      nodeId: node.id,
    });
  },
  []
);
```

**Phase 7 INTR-02:** mover lógica para canvas — `preventDefault()` no contextmenu; guardar ref `{x,y,button:2}`; `window.mouseup` abre menu só se distância < 5px; durante drag RMB suprimir menu. `NodeContextMenu`/`PaneContextMenu` permanecem iguais (close on click outside, lines 65–78)

---

### `src/types/flowchart.ts` (model, transform)

**Analog:** self — estender sem breaking

**Version literal hoje** (lines 80–86):

```typescript
export interface ReactFlowJson {
  /** Versão do schema serializado — usado para migrações futuras. */
  version: 1;
  nodes: ReactFlowNode[];
  edges: ReactFlowEdge[];
  viewport?: { x: number; y: number; zoom: number };
}
```

**Phase 7:** `version: 1 | 2`; opcionais em `ReactFlowEdge`: `sourceHandle?`, `targetHandle?`, `markerEnd?`, `markerStart?`, `controlPoints?`, `edgePathMode?`; em `ReactFlowNode`: `richtextContent?`, alias `parentId?` (manter `parentNode`); tipos `EdgeMarkerConfig`, `EdgePathMode`

---

### `src/lib/db/flowchart-queries.ts` (model, CRUD)

**Analog:** `toProcessFlowchart` + `getCurrentFlowchart`

**Read boundary** (lines 61–91, 94–106):

```typescript
function toProcessFlowchart(row: RowWithAuthor): ProcessFlowchart {
  return {
    // ...
    reactflow_json: row.reactflow_json,
    // ...
  };
}

export async function getCurrentFlowchart(
  processId: string
): Promise<ProcessFlowchart | null> {
  const { rows } = await pool.query<Row>(/* ... */);
  return rows[0] ? toProcessFlowchart(rows[0]) : null;
}
```

**Phase 7:** import `migrateReactFlowJson`; em `toProcessFlowchart`, se `row.reactflow_json` presente → `migrateReactFlowJson(row.reactflow_json)` antes de retornar (defesa em profundidade server-side)

---

### Entry points — `EMPTY` constants e import apply

**Analog:** `editor/index.tsx` (lines 16–17), `start-blank/route.ts` (lines 32–36), `graph-to-reactflow.ts` (line 125)

```typescript
const EMPTY_FLOW_JSON: ReactFlowJson = {
  version: 1,
  nodes: [],
  edges: [],
};
```

**Phase 7:** trocar para `version: 2` ou chamar `migrateReactFlowJson({ version: 1, nodes: [], edges: [] })`; `upload-document/apply/route.ts` — migrar antes de `appendFlowchartVersion`; `use-flow-draft.ts` `restoreLocalDraft` — migrar JSON retornado

---

### `src/app/globals.css` (config)

**Analog:** `.is-middle-panning` (lines 356–360)

```css
/* Feature G: feedback visual durante pan via middle-click no canvas. */
.is-middle-panning,
.is-middle-panning * {
  cursor: grabbing !important;
}
```

**Phase 7:** adicionar `.is-panning` (RMB) ou reutilizar mesma classe; wrapper mantém `cursor-grab`

---

## Shared Patterns

### Pure domain transforms (`src/lib/flowchart/`)

**Apply to:** `migrate-reactflow-json.ts`, `flow-history.ts`, `flow-clipboard.ts`

```typescript
import type { ReactFlowJson } from "@/types/flowchart";

export function transformJson(json: ReactFlowJson): ReactFlowJson {
  return { ...json, nodes: json.nodes.map(/* ... */) };
}
```

- Sem React, sem `fetch`, sem `pool`
- Funções puras testáveis com Vitest `environment: "node"`
- Comentários de negócio em pt-BR; identificadores em inglês

### Client hooks (`src/hooks/`)

**Apply to:** `use-flow-history.ts`, `use-flow-clipboard.ts`

```typescript
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
```

- Options/Result interfaces nomeadas
- `useRef` para guards (`isApplyingHistoryRef`, `suppressPersistUntilRef`)
- `console.error("[use-flow-history]", err)` em falhas
- Integração com `currentJson` do canvas → `useFlowDraft` debounce automático

### Editor canvas integration

**Apply to:** `canvas.tsx`, `node-frame.tsx`, `editable-edge.tsx`

```typescript
import { EditorActionsProvider } from "./editor-actions-context";
import { useNodesState, useEdgesState, useReactFlow } from "@xyflow/react";
```

- Mutações via `setNodes`/`setEdges` ou `applyWorkingTreeJson`
- Serialização sempre via `toFlowNode`/`toFlowEdge` antes de persistir
- `"use client"` obrigatório

### Vitest unit tests

**Apply to:** `*.test.ts` em `src/lib/flowchart/`

```typescript
import { describe, expect, it } from "vitest";
import type { ReactFlowJson, ReactFlowNode } from "@/types/flowchart";
```

- Helpers `node()` / `base` fixture reutilizáveis
- Fixture JSON em `__fixtures__/` quando grafo grande (ver `round-trip.test.ts`)
- Comando: `npm test -- src/lib/flowchart/migrate-reactflow-json.test.ts`

### API routes (sem auth novo)

**Apply to:** `start-blank`, `upload-document/apply`

```typescript
export const runtime = "nodejs";
import { requireAuth } from "@/lib/db/require-auth";
import { AuthError } from "@/lib/db/require-auth";
// try/catch → AuthError status; NextResponse.json
```

Fase 7 não adiciona rotas — só migrar JSON nos boundaries existentes

## No Analog Found

| File | Role | Data Flow | Reason |
|------|------|-----------|--------|
| `src/hooks/use-flow-clipboard.ts` | hook | event-driven | Nenhum hook com `window` copy/paste; padrão RF Pro não exportado OSS — seguir RESEARCH.md + listener pattern de `use-flow-draft` |
| `src/lib/flowchart/swimlane-layout.ts` | utility | transform | Só preservar campo `version` ao rebuild — diff mínimo, sem analog de migração |

## Metadata

**Analog search scope:** `src/lib/flowchart/`, `src/hooks/`, `src/components/processes/flowchart/editor/`, `src/types/`, `src/lib/db/flowchart-queries.ts`, `src/app/api/processes/[id]/flowchart/`, `src/lib/import/normalize/`, `src/app/globals.css`

**Files scanned:** ~18 analog files + RESEARCH.md + REQUIREMENTS.md Phase 7 rows

**Pattern extraction date:** 2026-06-23

## PATTERN MAPPING COMPLETE

**Phase:** 7 — Fundação do Editor Interativo  
**Files classified:** 21  
**Analogs found:** 19 / 21

### Coverage

- Files with exact analog: 14
- Files with role-match analog: 5
- Files with no analog: 2 (`use-flow-clipboard.ts` partial via draft listeners; `swimlane-layout.ts` trivial)

### Key Patterns Identified

- Migração JSON: funções puras imutáveis estilo `mark-ai-reviewed.ts` + normalização defensiva de `semantic-diff.ts`; testes estilo `semantic-diff.test.ts`
- Histórico: pilha snapshot pura + hook com debounce/refs de `use-flow-autosave.ts`; atalhos via `useKeyPress` (novo no projeto)
- Canvas RF: inverter props pan/scroll (lines 875–881); estender `handleWrapperMouseDown` + `.is-middle-panning` para RMB
- Handles: expandir par L/R (lines 534–546) para 8 handles com IDs; `ConnectionMode.Loose` no ReactFlow
- Edge toolbar: remover trigger `hovered || selected` (line 93); substituir por `toolbarOpen` elevado no canvas via `onEdgeDoubleClick`
- Serialização: pass-through `sourceHandle`/`targetHandle` em `toRfEdges`/`toFlowEdge` (hoje omitidos lines 991–1049)

### File Created

`.planning/phases/07-funda-o-do-editor-interativo/07-PATTERNS.md`

### Ready for Planning

Pattern mapping complete. Planner can now reference analog patterns in PLAN.md files.
