# Phase 8: Visual e Alinhamento Profissional — Pattern Map

**Mapped:** 2026-06-23  
**Files analyzed:** 19 (novos + modificados)  
**Analogs found:** 17 / 19

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `src/lib/flowchart/helper-lines.ts` | lib | transform | `src/lib/flowchart/layout-dagre.ts` | exact |
| `src/lib/flowchart/helper-lines.test.ts` | test | batch | `src/lib/flowchart/mark-ai-reviewed.test.ts` | exact |
| `src/lib/flowchart/marker-utils.ts` | lib | transform | `src/lib/flowchart/mark-ai-reviewed.ts` | role-match |
| `src/lib/flowchart/marker-utils.test.ts` | test | batch | `src/lib/flowchart/semantic-diff.test.ts` | exact |
| `src/lib/flowchart/migrate-reactflow-json.ts` | lib | transform | `src/lib/flowchart/mark-ai-reviewed.ts` | role-match |
| `src/lib/flowchart/migrate-reactflow-json.test.ts` | test | batch | `src/lib/flowchart/mark-ai-reviewed.test.ts` | exact |
| `src/lib/flowchart/edge-path.ts` | lib | transform | `editable-edge.tsx` → `getPathFor` | exact |
| `src/lib/flowchart/edge-path.test.ts` | test | batch | *(nenhum dedicado a paths)* | partial |
| `src/components/processes/flowchart/editor/helper-lines.tsx` | component | event-driven | `canvas.tsx` (`<Background>` child) | role-match |
| `src/components/processes/flowchart/editor/canvas.tsx` | component | event-driven | self (baseline) | exact |
| `src/components/processes/flowchart/editor/edge-types/editable-edge.tsx` | component | request-response | self + `node-frame.tsx` toolbar | exact |
| `src/components/processes/flowchart/editor/edge-types/index.ts` | config | — | self | exact |
| `src/components/processes/flowchart/editor/node-types/node-frame.tsx` | component | request-response | self + `editable-edge.tsx` label edit | exact |
| `src/components/processes/flowchart/editor/editor-actions-context.tsx` | provider | request-response | self | exact |
| `src/components/processes/flowchart/editor/toolbar.tsx` | component | — | self | exact |
| `src/lib/flowchart/node-palette.ts` | config | — | self | exact |
| `src/types/flowchart.ts` | types | — | self | exact |
| `src/app/globals.css` | CSS | — | self (tokens `--flow-*`) | exact |
| `src/lib/flowchart/round-trip.test.ts` | test | batch | self | exact |

**Nota de nomenclatura:** `08-UI-SPEC.md` nomeia o overlay como `helper-lines.tsx`; `08-RESEARCH.md` sugere `helper-lines-overlay.tsx`. Planner deve usar um único arquivo — preferir `helper-lines.tsx` (UI-SPEC).

---

## Pattern Assignments

### `src/lib/flowchart/helper-lines.ts` (lib, transform)

**Analog:** `src/lib/flowchart/layout-dagre.ts`

**Imports pattern** (lines 1-9):

```typescript
import dagre from "@dagrejs/dagre";
import type { FlowNodeType, ReactFlowEdge, ReactFlowNode } from "@/types";
```

**Core pure-function pattern** (lines 76-84, 128+):

```typescript
export function layoutDagreOnSubset(
  nodes: ReactFlowNode[],
  edges: ReactFlowEdge[],
  options: DagreOptions = {}
): ReactFlowNode[] {
  const opts = { ...DEFAULTS, ...options };
  if (!nodes.length) return nodes;
  // ... não muta entrada; retorna novo array
}
```

**Lane filter pattern** (lines 71-74, 100-101):

```typescript
/**
 * Aplica layout dagre. Lanes (`type === 'lane'`) são ignoradas pelo dagre
 * porque vivem como containers; seu posicionamento é controlado pelo
 * `swimlane-layout`.
 */
if (node.type === "lane") continue;
```

**Aplicar na Fase 8:** Mesma estrutura — módulo puro, imports de `@/types`, funções exportadas imutáveis (`getNodeBounds`, `computeHelperLines`, `getSnapPosition`), filtrar `type === "lane"` e o nó em drag. Constante `SNAP_DISTANCE = 4` (UI-SPEC) ou `5` (RESEARCH — alinhar ao checker).

---

### `src/lib/flowchart/helper-lines.test.ts` (test, batch)

**Analog:** `src/lib/flowchart/mark-ai-reviewed.test.ts`

**Imports + fixture inline** (lines 1-37):

```typescript
import { describe, expect, it } from "vitest";
import { /* funções */ } from "./helper-lines";
import type { ReactFlowJson } from "@/types/flowchart";

const json: ReactFlowJson = {
  version: 1,
  nodes: [ /* ... */ ],
  edges: [],
};
```

**Assertion pattern** (lines 39-43):

```typescript
describe("mark-ai-reviewed", () => {
  it("promoteSource só altera ai-generated", () => {
    expect(promoteSource("ai-generated")).toBe("ai-reviewed");
    expect(promoteSource("human")).toBe("human");
  });
```

**Aplicar:** Casos INTR-01 — snap top/center/bottom dentro do threshold; ignora self + lanes; early-exit quando distância > threshold.

---

### `src/lib/flowchart/marker-utils.ts` (lib, transform)

**Analog:** `src/lib/flowchart/mark-ai-reviewed.ts` + `semantic-diff.ts` (normalização de campos voláteis)

**Pure transform on JSON** (lines 11-22):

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
      data: { ...e.data, source: promoteSource(e.data.source) } },
    })),
  };
}
```

**Aplicar:** Funções `toEdgeMarkerJson`, `fromEdgeMarkerJson`, `defaultMarkerEnd()` — round-trip entre `EdgeMarker` runtime (`@xyflow/react`) e `EdgeMarkerJson` serializado. Importar `MarkerType` de `@xyflow/react` apenas se necessário para defaults; preferir strings `"arrow" | "arrowclosed"` no JSON persistido.

---

### `src/lib/flowchart/marker-utils.test.ts` (test, batch)

**Analog:** `src/lib/flowchart/semantic-diff.test.ts`

**Helper factory** (lines 5-20):

```typescript
function node(
  id: string,
  label: string,
  x = 0,
  y = 0,
  source: "human" | "ai-generated" | "ai-reviewed" = "human",
  extra?: Partial<ReactFlowNode>
): ReactFlowNode {
  return { id, type: "action", position: { x, y }, data: { label, source }, ...extra };
}
```

**Aplicar:** Assert round-trip `markerEnd` com `color`, `width`, `height`; `none` → `undefined`; default quando ausente.

---

### `src/lib/flowchart/migrate-reactflow-json.ts` (lib, transform) — dependência Phase 7

**Analog:** `src/lib/flowchart/mark-ai-reviewed.ts`

**Imutável map sobre edges** (lines 18-22):

```typescript
edges: json.edges.map((e) => ({
  ...e,
  data: { ...e.data, source: promoteSource(e.data.source) },
})),
```

**Aplicar (RESEARCH Pattern 2):**

```typescript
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

Se Phase 7 atrasar: stub mínimo na Wave 0 da Fase 8.

---

### `src/lib/flowchart/edge-path.ts` + `edge-path.test.ts` (lib/test, transform)

**Analog:** `src/components/processes/flowchart/editor/edge-types/editable-edge.tsx` → `getPathFor`

**Switch exhaustivo com default** (lines 259-278):

```typescript
function getPathFor(
  type: ReactFlowEdgeType,
  args: PathArgs
): [string, number, number] {
  let result: readonly [string, number, number, number, number];
  switch (type) {
    case "bezier":
      result = getBezierPath(args);
      break;
    case "straight":
      result = getStraightPath(args);
      break;
    case "smoothstep":
    case "default":
    default:
      result = getSmoothStepPath(args);
      break;
  }
  return [result[0], result[1], result[2]];
}
```

**Aplicar:** Extrair para `edge-path.ts`; adicionar `case "step": result = getSmoothStepPath({ ...args, borderRadius: 0 });` com `never` check no default após incluir `"step"` em `ReactFlowEdgeType`.

---

### `src/components/processes/flowchart/editor/helper-lines.tsx` (component, event-driven)

**Analog:** `canvas.tsx` — filho de `<ReactFlow>` + padrão CSS em `globals.css`

**Child inside ReactFlow** (lines 884-899):

```typescript
<Background
  variant={BackgroundVariant.Dots}
  gap={16}
  size={1}
  color="rgba(255,255,255,0.06)"
/>
<MiniMap /* ... */ />
<Controls />
```

**Viewport transform (RESEARCH — sem analog interno):** Usar `useStore((s) => s.transform)` de `@xyflow/react` ou `useReactFlow().flowToScreenPosition` (UI-SPEC). Nenhum uso existente no repo — seguir UI-SPEC (`flowToScreenPosition`).

**Overlay CSS pattern** (lines 356-360, globals.css):

```css
.is-middle-panning,
.is-middle-panning * {
  cursor: grabbing !important;
}
```

**Aplicar:** Canvas/SVG `position: absolute; inset: 0; pointer-events: none; z-index: 2`; stroke `var(--flow-helper-line)` dashed `4 4`.

---

### `src/components/processes/flowchart/editor/canvas.tsx` (component, event-driven)

**Analog:** self — estender handlers e serialização existentes

**Drag lifecycle hooks** (lines 866-869):

```typescript
onNodeDragStart={closeContextMenu}
onNodeContextMenu={handleNodeContextMenu}
onPaneContextMenu={handlePaneContextMenu}
onNodeDragStop={handleNodeDragStop}
```

**Estender com:** `onNodeDrag` (snap + set helper lines state), `onNodeDragStop` (snap final + clear lines). Compor com `handleNodeDragStop` swimlane existente (lines 690-717) — não substituir.

**defaultEdgeOptions + onConnect** (lines 433-451):

```typescript
const onConnect = useCallback(
  (connection: Connection) => {
    setEdges((eds) => {
      const id = `e-${connection.source}-${connection.target}-${Date.now()}`;
      return addEdge(
        {
          ...connection,
          id,
          type: "smoothstep",
          data: { source: "human", kind: "default" } satisfies FlowEdgeData,
        },
        eds
      );
    });
  },
  [setEdges]
);
```

**Aplicar:** Adicionar `markerEnd: { type: MarkerType.ArrowClosed, width: 16, height: 16, color: "var(--flow-edge-marker)" }` em `onConnect` e `defaultEdgeOptions` no `<ReactFlow>`.

**toRfEdges / toFlowEdge gap** (lines 991-1049):

```typescript
function toRfEdges(src: ReactFlowEdge[]): Edge[] {
  return src.map((e) => ({
    id: e.id,
    source: e.source,
    target: e.target,
    type: e.type,
    // markerEnd AUSENTE — Fase 8 deve incluir
    label: e.label,
    // ...
  }));
}

function toFlowEdge(e: Edge): ReactFlowEdge {
  return {
    id: e.id,
    source: e.source,
    target: e.target,
    type: (e.type ?? "smoothstep") as ReactFlowEdge["type"],
    // markerEnd AUSENTE — Fase 8 deve incluir
    label: typeof e.label === "string" ? e.label : undefined,
    animated: Boolean(e.animated),
    data,
  };
}
```

**Blueprint bg** (lines 844-849):

```typescript
style={{
  backgroundColor: "#0d1b2a",
  backgroundImage:
    "radial-gradient(circle, rgba(59, 130, 246, 0.22) 1px, transparent 1px)",
  backgroundSize: "24px 24px",
}}
```

**Aplicar:** Trocar por `backgroundColor: "var(--flow-canvas-bg)"`; remover `backgroundImage`; `<Background gap={20} color="var(--flow-canvas-grid)" />`.

**changeEdgeType pattern para setEdgeMarker** (lines 547-554):

```typescript
const changeEdgeType = useCallback(
  (edgeId: string, nextType: ReactFlowEdgeType) => {
    setEdges((eds) =>
      eds.map((e) => (e.id === edgeId ? { ...e, type: nextType } : e))
    );
  },
  [setEdges]
);
```

---

### `src/components/processes/flowchart/editor/edge-types/editable-edge.tsx` (component, request-response)

**Analog:** self + toolbar de `node-frame.tsx`

**Path + markers via BaseEdge** (lines 126-133):

```typescript
<BaseEdge
  id={id}
  path={edgePath}
  style={style}
  markerEnd={markerEnd}
  markerStart={markerStart}
  interactionWidth={20}
/>
```

**Toolbar container** (lines 196-199):

```typescript
<div
  className="mt-1 flex items-center gap-0.5 rounded-md border border-white/10 bg-foursys-surface/95 px-1 py-0.5 shadow-md"
  style={{ pointerEvents: "all" }}
  data-testid={`edge-toolbar-${id}`}
>
```

**ToolbarButton anti-propagation** (lines 315-324):

```typescript
<button
  type="button"
  title={title}
  onMouseDown={(e: ReactMouseEvent) => e.stopPropagation()}
  onClick={(e: ReactMouseEvent) => {
    e.stopPropagation();
    onClick();
  }}
  className={`h-6 w-6 inline-flex items-center justify-center rounded hover:bg-white/5 ${klass}`}
>
```

**Gap a corrigir — showToolbar hover** (lines 62-63, 93):

```typescript
const [hovered, setHovered] = useState(false);
// ...
const showToolbar = (hovered || selected) && !editing;
```

**Aplicar EDGE-07:** `showToolbar = selected && !editing` (duplo-clique seleciona edge). Substituir `cycleCurve` (lines 115-120) por toggle group 4 tipos. Adicionar picker marker (3 botões) + Select tamanho — reutilizar `ToolbarButton` com prop `active` para estado selecionado.

**Label WYSIWYG já correto na edge** (lines 171-187) — copiar estilo para `node-frame` (sem border no input).

---

### `src/components/processes/flowchart/editor/edge-types/index.ts` (config)

**Analog:** self

```typescript
export const EDGE_TYPES: EdgeTypes = {
  smoothstep: EditableEdge,
  default: EditableEdge,
  bezier: EditableEdge,
  straight: EditableEdge,
  step: EditableEdge, // NOVO
};
```

---

### `src/components/processes/flowchart/editor/node-types/node-frame.tsx` (component, request-response)

**Analog:** self + label edit de `editable-edge.tsx`

**textBlockStyle canônico** (lines 269-284):

```typescript
const textBlockStyle = useMemo<CSSProperties>(
  () => ({
    position: "relative",
    zIndex: 1,
    width: meta.textMaxWidth,
    maxWidth: meta.textMaxWidth,
    padding: meta.textPadding,
    textAlign: meta.align,
    fontSize: "clamp(11px, calc(0.9cqi + 10px), 15px)",
    lineHeight: 1.3,
    wordBreak: "break-word",
    overflowWrap: "anywhere",
    hyphens: "auto",
  }),
  [meta]
);
```

**Gap EDIT-01 — input com chrome** (lines 444-461):

```typescript
<input
  style={{
    width: "100%",
    background: "transparent",
    border: "1px solid rgba(255,255,255,0.4)",  // REMOVER
    borderRadius: 4,                               // REMOVER
    padding: "2px 4px",                            // REMOVER — usar só meta.textPadding no wrapper
    fontSize: "inherit",
    textAlign: "inherit" as CSSProperties["textAlign"],
    outline: "none",
  }}
/>
```

**Aplicar (UI-SPEC):** Manter `<input>`; estilo = `{ ...textBlockStyle, width: "100%", border: "none", padding: 0, background: "transparent", outline: "none" }` — padding vem do wrapper `textBlockStyle` pai.

**NodeResizer atual → EDIT-03** (lines 288-304):

```typescript
<NodeResizer
  isVisible={selected}
  handleStyle={{
    width: 8,
    height: 8,
    borderRadius: 2,
    background: "rgb(var(--c-accent))",
    border: "1px solid rgb(var(--c-bg))",
  }}
  lineStyle={{ borderColor: "rgb(var(--c-accent))", borderWidth: 1 }}
/>
```

**Aplicar:** 6×6px, repouso `rgba(255,255,255,0.45)`, hover accent; hit area 44×44 via wrapper/`::after`.

**Commit pattern** (lines 207-227):

```typescript
function commit() {
  const next = draft.trim() || palette.defaultLabel;
  setEditing(false);
  if (next === nodeData.label) return;
  setNodes((prev) =>
    prev.map((n) => {
      if (n.id !== id) return n;
      const merged: FlowNodeData = {
        ...existing,
        label: next,
        source: existing.source === "ai-generated" ? "human" : existing.source,
      };
      return { ...n, data: merged as unknown as Record<string, unknown> };
    })
  );
}
```

---

### `src/components/processes/flowchart/editor/editor-actions-context.tsx` (provider)

**Analog:** self — estender interface + provider

**Interface + useMemo value** (lines 19-42, 64-90):

```typescript
export interface EditorActions {
  changeEdgeType: (edgeId: string, type: ReactFlowEdgeType) => void;
  setEdgeLabel: (edgeId: string, label: string) => void;
  // NOVO: setEdgeMarker: (edgeId: string, marker: EdgeMarker | undefined) => void;
}

const value = useMemo<EditorActions>(
  () => ({ /* incluir setEdgeMarker */ }),
  [/* deps */]
);
```

Wire em `canvas.tsx` `EditorActionsProvider` (lines 810-821) espelhando `changeEdgeType`.

---

### `src/components/processes/flowchart/editor/toolbar.tsx` (component)

**Analog:** self — paleta draggable

**Draggable palette button** (lines 68-80):

```typescript
<button
  draggable
  onDragStart={(e) => onDragStart(e, type)}
  className="flex flex-col items-center gap-1 rounded-md border border-white/10 bg-foursys-surface/70 hover:bg-foursys-surface-2 px-2 py-2 text-[10px] text-foursys-text transition-colors cursor-grab active:cursor-grabbing"
  style={{ borderTop: `3px solid ${item.borderVar}` }}
>
  <Icon className="h-4 w-4" />
  {item.shortLabel}
</button>
```

**Aplicar DSGN-02:** `bg-foursys-surface/80`; ícones `text-foursys-text-muted hover:text-foursys-text`; fill vem de tokens CSS atualizados em `globals.css` (não saturados no botão).

---

### `src/lib/flowchart/node-palette.ts` (config)

**Analog:** self — só referencia vars CSS

```typescript
colorVar: "var(--flow-node-action)",
borderVar: "var(--flow-node-action-border)",
```

**Aplicar:** Se nomes de tokens permanecem iguais, **nenhuma alteração** além de comentário; valores mudam em `globals.css`. Se renomear tokens, atualizar strings aqui.

---

### `src/types/flowchart.ts` (types)

**Analog:** self

**Union type pattern** (lines 64-68):

```typescript
export type ReactFlowEdgeType =
  | "smoothstep"
  | "default"
  | "bezier"
  | "straight";
```

**Aplicar:**

```typescript
export type ReactFlowEdgeType =
  | "smoothstep"
  | "default"
  | "bezier"
  | "straight"
  | "step";

type EdgeMarkerJson =
  | { type: "arrow" | "arrowclosed"; color?: string; width?: number; height?: number }
  | null;

export interface ReactFlowEdge {
  // ...existente...
  markerEnd?: EdgeMarkerJson;
  markerStart?: EdgeMarkerJson;
}
```

Manter `version: 1` — campos opcionais only (SCHM-01).

---

### `src/app/globals.css` (CSS)

**Analog:** self — bloco tokens flow (lines 56-76)

```css
--flow-node-start: #166534;
--flow-node-start-border: #22c55e;
--flow-ai-overlay: rgba(168, 85, 247, 0.18);
--flow-edge-default: #94a3b8;
--flow-edge-exception: #f472b6;
```

**React Flow diff overrides pattern** (lines 362-376):

```css
.react-flow__node.flow-diff-added {
  box-shadow: 0 0 0 2px var(--flow-diff-added-border);
  background-color: var(--flow-diff-added);
}
```

**Aplicar:** Novos tokens `--flow-canvas-*`, `--flow-helper-line*`, `--flow-edge-marker`; refatorar `--flow-node-*` para fills muted (UI-SPEC); adicionar `.react-flow__controls-button` overrides; reduzir `--flow-ai-overlay` opacidade se DSGN pass.

---

### `src/lib/flowchart/round-trip.test.ts` (test, modificar)

**Analog:** self

**Estender com assert markerEnd** após implementar serialização:

```typescript
it("preserva contagem de nós e edges", () => {
  const mermaid = reactFlowToMermaid(fixture);
  const { json } = mermaidToReactFlow(mermaid, { defaultSource: "ai-generated" });
  expect(json.edges.length).toBe(fixture.edges.length);
});
```

Adicionar caso dedicado: fixture JSON com `markerEnd` → `toRfEdges` → `toFlowEdge` round-trip (pode viver em `marker-utils.test.ts` se canvas helpers forem extraídos).

---

## Shared Patterns

### Pure lib modules (`src/lib/flowchart/`)

**Source:** `layout-dagre.ts`, `mark-ai-reviewed.ts`  
**Apply to:** `helper-lines.ts`, `marker-utils.ts`, `migrate-reactflow-json.ts`, `edge-path.ts`

```typescript
import type { ReactFlowJson, ReactFlowNode } from "@/types/flowchart";

/** Função pura — sem React, sem fetch, sem pool. */
export function transformJson(json: ReactFlowJson): ReactFlowJson {
  return { ...json, edges: json.edges.map(/* ... */) };
}
```

### EditorActions → canvas mutations

**Source:** `canvas.tsx` lines 547-611 + `editor-actions-context.tsx`  
**Apply to:** `setEdgeMarker`, `changeEdgeType`

```typescript
const setEdgeMarker = useCallback(
  (edgeId: string, markerEnd: Edge["markerEnd"]) => {
    setEdges((eds) =>
      eds.map((e) => (e.id === edgeId ? { ...e, markerEnd } : e))
    );
  },
  [setEdges]
);
```

### Floating toolbar (node + edge)

**Source:** `node-frame.tsx` lines 316-362, `editable-edge.tsx` lines 196-240  
**Apply to:** marker picker, type toggle

```typescript
className="flex items-center gap-0.5 rounded-md border border-white/10 bg-foursys-surface/95 px-1 py-0.5 shadow-md"
// Botões: h-6 w-6, active → text-foursys-accent
```

### Toggle segment (sem ToggleGroup no repo)

**Source:** `node-frame.tsx` type switcher grid (lines 373-407)  
**Apply to:** EDGE-04 traçado + EDGE-05 marker — 3–4 `ToolbarButton` com `active` prop; alternativa: instalar shadcn `ToggleGroup` conforme UI-SPEC (registry safety: shadcn official).

### Vitest unit tests

**Source:** `mark-ai-reviewed.test.ts`, `semantic-diff.test.ts`  
**Apply to:** todos os `*.test.ts` novos

```typescript
import { describe, expect, it } from "vitest";
import type { ReactFlowJson } from "@/types/flowchart";
```

Comando wave: `npx vitest run src/lib/flowchart/helper-lines.test.ts src/lib/flowchart/marker-utils.test.ts`

### CSS design tokens

**Source:** `globals.css` + `node-palette.ts` indirection  
**Apply to:** DSGN-01/02 — nunca hardcode cor saturada em componentes; usar `var(--flow-*)`.

### XSS guard (contentEditable fallback)

**Source:** RESEARCH Security — se usar `contentEditable`, commit via `textContent` only. UI-SPEC prefere `<input>` sem chrome — menor risco.

---

## No Analog Found

| File | Role | Data Flow | Reason |
|------|------|-----------|--------|
| `helper-lines.tsx` (overlay) | component | event-driven | Nenhum overlay custom com `useStore`/`flowToScreenPosition` no repo — seguir UI-SPEC + RESEARCH OSS |
| `edge-path.test.ts` | test | batch | Lógica hoje inline em `editable-edge.tsx`; primeiro teste de path geometry do projeto |
| shadcn `ToggleGroup` / `Select` | UI primitive | — | Não instalados em `src/components/ui/`; UI-SPEC recomenda — planner pode `npx shadcn add toggle-group select` ou replicar padrão `ToolbarButton` |

---

## Metadata

**Analog search scope:** `src/lib/flowchart/`, `src/components/processes/flowchart/editor/`, `src/types/flowchart.ts`, `src/app/globals.css`, `src/components/ui/`  
**Files scanned:** ~35  
**Pattern extraction date:** 2026-06-23

**Dependência Phase 7 (hard):** `migrateReactFlowJson`, EDGE-07 (toolbar edge só duplo-clique), `setEdgeMarker` no context — grep confirma ausência de `migrateReactFlowJson` no codebase atual.

---

## PATTERN MAPPING COMPLETE

**Phase:** 8 — Visual e Alinhamento Profissional  
**Files classified:** 19  
**Analogs found:** 17 / 19

### Coverage

- Files with exact analog: 12
- Files with role-match analog: 5
- Files with no analog: 2 (+ shadcn primitives opcionais)

### Key Patterns Identified

- Libs puras em `src/lib/flowchart/` seguem `layout-dagre.ts` / `mark-ai-reviewed.ts` — imutáveis, `@/types`, Vitest com fixtures inline.
- Mutações de edge/nó fluem `EditorActionsContext` → callbacks `setEdges`/`setNodes` em `canvas.tsx` (copiar `changeEdgeType`).
- Toolbars flutuantes usam container `bg-foursys-surface/95` + botões `h-6 w-6` com `stopPropagation`.
- Tokens visuais centralizados em `globals.css`; `node-palette.ts` só referencia `var(--flow-node-*)`.
- Gap principal de persistência: `toRfEdges`/`toFlowEdge` omitem `markerEnd` — corrigir antes de UAT EDGE-03.

### File Created

`.planning/phases/08-visual-alinhamento-profissional/08-PATTERNS.md`

### Ready for Planning

Pattern mapping complete. Planner can now reference analog patterns in PLAN.md files.
