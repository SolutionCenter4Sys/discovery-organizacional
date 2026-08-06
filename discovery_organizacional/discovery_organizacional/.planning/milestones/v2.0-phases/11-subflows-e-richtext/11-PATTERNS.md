# Phase 11: Subflows e Richtext — Pattern Map

**Mapped:** 2026-06-23  
**Files analyzed:** 14 (novos + modificados)  
**Analogs found:** 12 / 14

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `src/lib/flowchart/subflow-utils.ts` | utility | transform | `src/lib/flowchart/layout-dagre.ts` | exact |
| `src/lib/flowchart/subflow-utils.test.ts` | test | batch | `src/lib/flowchart/semantic-diff.test.ts` | exact |
| `src/components/processes/flowchart/editor/node-types/subprocess-node.tsx` | component | request-response | `lane-node.tsx` + `node-frame.tsx` | role-match |
| `src/components/processes/flowchart/editor/node-types/subflow-richtext-editor.tsx` | component | event-driven | `editable-edge.tsx` + `node-frame.tsx` | partial |
| `src/components/processes/flowchart/editor/canvas.tsx` | component | event-driven | self (`handleNodeDragStop` swimlane) | exact |
| `src/types/flowchart.ts` | types | — | self (`parentNode`, `richtextContent` já parciais) | exact |
| `src/lib/flowchart/migrate-reactflow-json.ts` | utility | transform | `mark-ai-reviewed.ts` + `semantic-diff.ts` | role-match (Phase 7 — ainda não existe) |
| `src/lib/flowchart/semantic-diff.ts` | utility | transform | self | exact |
| `src/lib/flowchart/semantic-diff.test.ts` | test | batch | self | exact |
| `src/hooks/use-flow-clipboard.ts` | hook | event-driven | `use-flow-draft.ts` | role-match (Phase 7 — ainda não existe) |
| `src/lib/flowchart/flow-clipboard.ts` | utility | transform | `canvas.tsx` `duplicateNode` | partial (Phase 7 — ainda não existe) |
| `src/lib/flowchart/reactflow-to-mermaid.ts` | utility | transform | self (`subprocess` case) | exact |
| `src/app/globals.css` | config | — | self (tokens `--flow-node-*`) | exact |
| `package.json` | config | — | self (`@xyflow/react`, `react-markdown`) | exact |

**Nota de schema:** `flowchart.ts` hoje expõe `richtextContent` em `ReactFlowNode` (L75); UI-SPEC/RESEARCH exemplificam `data.richtextContent`. Planner deve **unificar** um único local (recomendação: `data.richtextContent` alinhado ao Tiptap `onUpdate` → `setNodes` em `data`, espelhando `label`).

**Dependência Phase 7 (bloqueante):** `migrate-reactflow-json.ts`, `use-flow-clipboard.ts`, `flow-clipboard.ts` ainda ausentes no codebase — padrões vêm de `07-PATTERNS.md` + código atual de `canvas.tsx`.

---

## Pattern Assignments

### `src/lib/flowchart/subflow-utils.ts` (utility, transform)

**Analog:** `src/lib/flowchart/layout-dagre.ts`

**Imports pattern** (layout-dagre lines 8-9):

```typescript
import type { FlowNodeType, ReactFlowEdge, ReactFlowNode } from "@/types";
```

**Core pure-function pattern** (layout-dagre lines 1-7, 76-84):

```typescript
/**
 * Recebe nodes + edges no formato React Flow, calcula posições e devolve
 * uma nova lista de nodes com `position` atualizado. Não muta os arrays
 * de entrada.
 */
export function layoutDagreOnSubset(
  nodes: ReactFlowNode[],
  edges: ReactFlowEdge[],
  options: DagreOptions = {}
): ReactFlowNode[] {
  const opts = { ...DEFAULTS, ...options };
  if (!nodes.length) return nodes;
  // ...
}
```

**Lane/parent awareness** (swimlane-layout lines 87-88 — mesmo conceito de `parentNode`):

```typescript
} else if (node.parentNode) {
  laneId = node.parentNode;
```

**Implementar em subflow-utils:**
- `sortNodesParentsFirst(nodes)` — DFS pai→filho (RESEARCH Pattern 2)
- `findSubflowParentAt(point, nodes, selfId)` — hit-test retângulo subprocesso
- `assignParentAtPoint(node, parent, nodes)` — `parentId`, `extent: "parent"`, posição relativa
- `collectDescendantIds(parentId, nodes)` — recursivo para delete cascade
- `cloneSubflowSubtree(rootId, nodes, edges, idFactory?)` — remap IDs + edges internas
- Filtrar `type === "lane"` e guard `layoutMode === "flow"` nos callers (não nesta lib pura)
- Usar tipos mínimos `{ id, type, position, width?, height?, parentNode?, parentId? }` ou `ReactFlowNode` de `@/types`

---

### `src/lib/flowchart/subflow-utils.test.ts` (test, batch)

**Analog:** `src/lib/flowchart/semantic-diff.test.ts`

**Fixture helper** (semantic-diff.test lines 1-26):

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
```

**Casos obrigatórios:** pai antes de filhos após `sortNodesParentsFirst`; hit-test dentro/fora bounds; `cloneSubflowSubtree` remapa `parentId`; `collectDescendantIds` para delete; comando `npm test -- src/lib/flowchart/subflow-utils.test.ts`

---

### `src/components/processes/flowchart/editor/node-types/subprocess-node.tsx` (component, request-response)

**Analog:** `lane-node.tsx` (container custom, **não** NodeFrame) + `node-frame.tsx` (NodeResizer, NodeToolbar, WYSIWYG label)

**Container sem NodeFrame** (lane-node lines 7-24):

```typescript
/**
 * Lane (Feature 02.06) — container horizontal full-width que aceita
 * outros nós como children via `parentNode`.
 * Não usa NodeFrame porque tem layout próprio (label à esquerda + área droppable).
 */
export const LaneNode = memo(function LaneNode(props: NodeProps) {
  const data = props.data as unknown as FlowNodeData;
  return (
    <div
      style={{
        width: props.width ?? 1200,
        height: props.height ?? 160,
        background: "var(--flow-node-lane)",
        border: `1px dashed var(--flow-node-lane-border)`,
        borderRadius: 8,
        position: "relative",
      }}
    >
```

**NodeResizer + seleção** (node-frame lines 287-304):

```typescript
<NodeResizer
  isVisible={selected}
  minWidth={meta.minWidth}
  minHeight={meta.minHeight}
  keepAspectRatio={meta.keepAspectRatio}
  lineStyle={{
    borderColor: "rgb(var(--c-accent))",
    borderWidth: 1,
  }}
  handleStyle={{
    width: 8,
    height: 8,
    borderRadius: 2,
    background: "rgb(var(--c-accent))",
    border: "1px solid rgb(var(--c-bg))",
  }}
/>
```

**WYSIWYG label commit** (node-frame lines 207-227):

```typescript
function commit() {
  const next = draft.trim() || palette.defaultLabel;
  setEditing(false);
  if (next === nodeData.label) return;
  setNodes((prev) =>
    prev.map((n) => {
      if (n.id !== id) return n;
      const existing = n.data as unknown as FlowNodeData;
      const merged: FlowNodeData = {
        ...existing,
        label: next,
        source:
          existing.source === "ai-generated" ? "human" : existing.source,
      };
      return {
        ...n,
        data: merged as unknown as Record<string, unknown>,
      };
    })
  );
}
```

**NodeToolbar** (node-frame lines 306-363):

```typescript
<NodeToolbar
  isVisible={selected && !editing}
  position={Position.Top}
  offset={8}
>
  <div className="flex items-center gap-0.5 rounded-md border border-white/10 bg-foursys-surface/95 px-1 py-0.5 shadow-md">
    <button type="button" title="Editar texto" onClick={() => setEditing(true)} /* h-6 w-6 */ />
    {/* Comentários, Duplicar, Excluir — reutilizar actions */}
  </div>
</NodeToolbar>
```

**Aplicar Phase 11:**
- Refatorar de `NodeFrame` wrapper (subprocess-node atual L7-9) para layout coluna: header 36px + corpo richtext + overlay drop hint
- Default `width: 420`, `height: 300`; `minWidth: 280`, `minHeight: 180`
- `showHandles={false}` — sem `Handle` no container pai
- Ícone `Layers` no header; tokens `--flow-subflow-*` (UI-SPEC)
- Importar `SubflowRichtextEditor` como filho do corpo
- Drop hint tracejado quando `selected` e zero filhos com `parentId === id`

---

### `src/components/processes/flowchart/editor/node-types/subflow-richtext-editor.tsx` (component, event-driven)

**Analog:** `editable-edge.tsx` (isolamento RF + edição inline) — **sem** analog Tiptap no repo

**nodrag/nopan pattern** (editable-edge lines 135-146):

```typescript
<EdgeLabelRenderer>
  <div
  onMouseEnter={() => setHovered(true)}
  onMouseLeave={() => setHovered(false)}
  style={{
    position: "absolute",
    transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
    pointerEvents: "all",
    zIndex: 5,
  }}
  className="nodrag nopan"
>
```

**Debounce para persistência** (use-flow-autosave lines 57-59, 17-19):

```typescript
/** Tempo de debounce em ms — default 1s (alinhado ao plano F1). */
debounceMs?: number;
const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
```

**Implementar:**
- `"use client"`; imports no topo: `@tiptap/react`, `@tiptap/starter-kit`, `@tiptap/extension-link`, `Button` shadcn para BubbleMenu
- `useEditor({ extensions: [StarterKit, Link.configure({...})], content, onUpdate })`
- `editorProps.attributes.class`: `"nodrag nopan nokey prose prose-sm ..."` (RESEARCH Pattern 3)
- Debounce **400ms** no `onChange` → callback `onContentChange(html)` (UI-SPEC)
- `Link.configure({ openOnClick: false, autolink: true, protocols: ["http", "https", "mailto"], validate })`
- BubbleMenu de `@tiptap/react/menus` com botões `h-6 w-6` (mesmo chrome da NodeToolbar)
- Read-only quando `!selected`: sem toolbar; `pointer-events: none` em links durante pan
- **Sem** `Dialog`/`Sheet` shadcn para edição

**Fallback display (opcional):** `react-markdown` já usado em `node-comment-popover.tsx` L4 — só para modo read-only se não usar Tiptap `editable: false`

---

### `src/components/processes/flowchart/editor/canvas.tsx` (component, event-driven)

**Analog:** self — estender `handleNodeDragStop`, mappers, delete/duplicate

**Mapper parentId ↔ parentNode** (canvas lines 972-988, 1018-1033):

```typescript
function toRfNodes(src: ReactFlowNode[], commentsCountByNode?: Record<string, number>): Node[] {
  return src.map((n) => ({
    id: n.id,
    type: n.type,
    position: n.position,
    parentId: n.parentNode,
    width: n.width,
    height: n.height,
    data: { ...n.data, __commentsCount: commentsCountByNode?.[n.id] ?? 0 },
  }));
}

function toFlowNode(n: Node): ReactFlowNode {
  const parentId = (n as Node & { parentId?: string }).parentId;
  return {
    id: n.id,
    type: (n.type ?? "action") as FlowNodeType,
    position: n.position,
    parentNode: parentId,
    width: typeof n.width === "number" ? n.width : undefined,
    height: typeof n.height === "number" ? n.height : undefined,
    data: rest,
  };
}
```

**Extender mappers Phase 11:**
- `toRfNodes`: pass-through `extent`, `zIndex`, `richtextContent` (ou em `data` se unificado)
- `toFlowNode`: ler `extent` de `Node`; persistir `richtextContent`

**handleNodeDragStop existente (swimlane)** (lines 686-717):

```typescript
const handleNodeDragStop = useCallback(
  (_event: unknown, node: Node) => {
    if (layoutMode !== "swimlane") return;
    const parentId = (node as Node & { parentId?: string }).parentId;
    if (!parentId) return;
    // ... promove area_id da lane
  },
  [layoutMode, lanes, setNodes]
);
```

**Aplicar:** ramo paralelo `if (layoutMode === "flow")` → `findSubflowParentAt` + `assignParentAtPoint` + `sortNodesParentsFirst`; **não** misturar com lógica de lane sem guard explícito

**duplicateNode flat** (lines 504-522) — substituir/estender para subárvore via `cloneSubflowSubtree`:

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
        position: { x: original.position.x + 40, y: original.position.y + 40 },
      };
      return [...nds, cloned];
    });
  },
  [setNodes]
);
```

**deleteSelection** (lines 489-492) — estender: se subprocesso selecionado, incluir `collectDescendantIds`

**Keyboard guard** (lines 720-731) — estender além de INPUT/TEXTAREA:

```typescript
if (target?.tagName === "INPUT" || target?.tagName === "TEXTAREA") return;
```

Adicionar: `if (target?.closest(".ProseMirror")) return;` antes de Delete e undo canvas (RESEARCH Pitfall 2)

**addNodeAt / onDrop subprocess** (lines 614-631): ao criar `type: "subprocess"`, setar `width: 420`, `height: 300`, `zIndex: 0`

**onNodeDragStop** já wired (line 869): `onNodeDragStop={handleNodeDragStop}`

---

### `src/types/flowchart.ts` (types)

**Analog:** self

**Campos v2 já presentes** (lines 70-81):

```typescript
/** Quando o nó vive dentro de uma lane (Feature 02.06). */
parentNode?: string;
/** Alias v2 de parentNode — normalizado pelo migrador. */
parentId?: string;
/** Conteúdo rich text opcional (v2). */
richtextContent?: string;
```

**Adicionar Phase 11:**

```typescript
/** Restringe drag do filho aos bounds do pai (React Flow sub-flows). */
extent?: "parent" | [[number, number], [number, number]];
```

**Opcional em `FlowNodeData`:** mover `richtextContent` para `data` se unificar com UI-SPEC:

```typescript
export interface FlowNodeData {
  label: string;
  source: SourceAttribution;
  /** HTML Tiptap do painel inline do subprocesso (v2). */
  richtextContent?: string;
  // ...
}
```

**Union exhaustive:** manter `FlowNodeType` com `"subprocess"` — sem novo tipo `group`

---

### `src/lib/flowchart/migrate-reactflow-json.ts` (utility, transform — Phase 7 dep)

**Analog:** `mark-ai-reviewed.ts` + `semantic-diff.ts` (via `07-PATTERNS.md`; arquivo ainda não existe)

**Pure transform** (mark-ai-reviewed lines 11-22):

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

**Phase 11 delta:** em `migrateNode`, pass-through `richtextContent`, `extent`, normalizar `parentNode ?? parentId`; garantir `sortNodesParentsFirst` no output se hierarquia presente

---

### `src/lib/flowchart/semantic-diff.ts` (utility, transform)

**Analog:** self

**nodeSemanticSignature atual** (lines 20-28):

```typescript
function nodeSemanticSignature(node: ReactFlowNode): string {
  return JSON.stringify({
    type: node.type,
    label: node.data.label,
    source: node.data.source,
    area_id: node.data.area_id ?? null,
    parentNode: node.parentNode ?? null,
  });
}
```

**Phase 11:** incluir `richtextContent` (node ou `data` conforme decisão de schema) e `extent` na assinatura; incluir `parentId` alias se divergir de `parentNode`

---

### `src/lib/flowchart/semantic-diff.test.ts` (test, batch)

**Analog:** self

**Adicionar caso:**

```typescript
it("detecta mudança em richtextContent", () => {
  const withRichtext: ReactFlowJson = {
    version: 2,
    nodes: [node("sf1", "Sub", 0, 0, "human", { type: "subprocess", richtextContent: "<p>A</p>" })],
    edges: [],
  };
  const changed: ReactFlowJson = {
    version: 2,
    nodes: [node("sf1", "Sub", 0, 0, "human", { type: "subprocess", richtextContent: "<p>B</p>" })],
    edges: [],
  };
  expect(hasSemanticDiff(changed, withRichtext)).toBe(true);
});
```

---

### `src/hooks/use-flow-clipboard.ts` (hook, event-driven — Phase 7 dep)

**Analog:** `use-flow-draft.ts` + `07-PATTERNS.md`

**Window listener pattern** (use-flow-draft lines 61-68):

```typescript
const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

const cancelDebounce = useCallback(() => {
  if (timerRef.current) {
    clearTimeout(timerRef.current);
    timerRef.current = null;
  }
}, []);
```

**Phase 11 delta (HIST-01):** ao colar seleção com subprocesso pai, chamar `cloneSubflowSubtree` de `subflow-utils.ts`; após paste, `sortNodesParentsFirst`; offset `+24px` (UI-SPEC)

---

### `src/lib/flowchart/flow-clipboard.ts` (utility, transform — Phase 7 dep)

**Analog:** `canvas.tsx` `duplicateNode` (lines 504-522)

**Extrair para puro** (07-PATTERNS): `remapPastedSelection(nodes, edges)` → Phase 11 estender com `cloneSubflowSubtree` quando raiz é `type === "subprocess"`

---

### `src/lib/flowchart/reactflow-to-mermaid.ts` (utility, transform — delta documentação)

**Analog:** self

**subprocess render** (lines 42-43, 71):

```typescript
case "subprocess":
  return `[[${safe}]]`;
// ...
"classDef subprocess fill:#581c87,stroke:#c084fc,color:#fff",
```

**Phase 11:** **sem** export de `richtextContent` nem hierarquia `parentNode` — filhos exportam flat (RESEARCH Pitfall 6). Comentário JSDoc na função documentando limitação v2.0

---

### `src/app/globals.css` (config)

**Analog:** self (tokens flow lines 55-76)

```css
--flow-node-subprocess: #581c87;
--flow-node-subprocess-border: #c084fc;
--flow-node-lane: rgba(255, 255, 255, 0.03);
```

**Adicionar bloco Phase 11** (UI-SPEC):

```css
/* Subflow container (Phase 11) */
--flow-subflow-bg: rgba(255, 255, 255, 0.05);
--flow-subflow-header-bg: rgba(255, 255, 255, 0.06);
--flow-subflow-border: var(--flow-node-subprocess-border);
--flow-subflow-drop-hint: rgba(255, 255, 255, 0.12);
--flow-subflow-drop-active: rgb(var(--c-accent));
--flow-subflow-richtext-bg: rgba(0, 0, 0, 0.15);
--flow-subflow-richtext-placeholder: rgb(var(--c-text-dim));
--flow-richtext-selection: rgba(var(--c-primary), 0.35);
```

**Estilos `.ProseMirror` dentro do subflow** — scoped selector ex.: `.subflow-richtext .ProseMirror { font-size: 14px; line-height: 1.5; }`

---

### `package.json` (config)

**Analog:** self — padrão de dependências existentes

```json
"@xyflow/react": "^12.10.2",
"react-markdown": "^9.1.0",
```

**Adicionar (RESEARCH):**

```bash
npm install @tiptap/react@^3.27.1 @tiptap/core@^3.27.1 @tiptap/pm@^3.27.1 @tiptap/starter-kit@^3.27.1 @tiptap/extension-link@^3.27.1
```

Peers React 19 compatíveis. **Não** adicionar `prosemirror-*` diretos — usar `@tiptap/pm`

---

## Shared Patterns

### Parent/child serialização React Flow v12

**Source:** `src/components/processes/flowchart/editor/canvas.tsx` (lines 980-981, 1023-1029)  
**Apply to:** `canvas.tsx`, `migrate-reactflow-json.ts`, `subflow-utils.ts`

```typescript
// Persistência: parentNode no JSON canônico
// Runtime RF: parentId no Node
parentId: n.parentNode,  // toRfNodes
parentNode: parentId,    // toFlowNode
```

### Container node sem NodeFrame

**Source:** `src/components/processes/flowchart/editor/node-types/lane-node.tsx`  
**Apply to:** `subprocess-node.tsx`

Lane e subprocess compartilham: layout próprio, dimensões explícitas `width`/`height`, filhos via RF `parentId` — não usar `NodeFrame` retangular pequeno.

### Isolamento de eventos no canvas

**Source:** `editable-edge.tsx` L145 + `canvas.tsx` L723-724  
**Apply to:** `subflow-richtext-editor.tsx`, `canvas.tsx` keyboard handlers

```typescript
className="nodrag nopan"           // edge label
// canvas delete guard:
if (target?.tagName === "INPUT" || target?.tagName === "TEXTAREA") return;
// Phase 11 add:
if (target?.closest(".ProseMirror")) return;
```

### Mutação de nó via setNodes

**Source:** `node-frame.tsx` L211-226  
**Apply to:** título subprocesso, `richtextContent` debounced

```typescript
setNodes((prev) =>
  prev.map((n) => {
    if (n.id !== id) return n;
    return { ...n, data: { ...existing, label: next } };
  })
);
```

### Lib pura imutável + Vitest

**Source:** `layout-dagre.ts`, `mark-ai-reviewed.ts`, `semantic-diff.test.ts`  
**Apply to:** `subflow-utils.ts`, `semantic-diff.ts`

- Imports `import type` de `@/types` ou `@/types/flowchart`
- Funções exportadas não mutam entrada; retornam novo array/objeto
- Testes com fixtures inline `node()` helper; `describe`/`it` em pt-BR nos nomes de comportamento

### Tokens CSS centralizados

**Source:** `globals.css` + `node-palette.ts`  
**Apply to:** `subprocess-node.tsx`, `subflow-richtext-editor.tsx`

```typescript
colorVar: "var(--flow-node-subprocess)",
borderVar: "var(--flow-node-subprocess-border)",
```

Novos tokens `--flow-subflow-*` — nunca hardcode `#a78bfa` em componentes.

### Autosave sem alteração estrutural

**Source:** `use-flow-autosave.ts` — serializa `ReactFlowJson` inteiro via `JSON.stringify`  
**Apply to:** `richtextContent` persiste automaticamente no JSONB; **não** criar coluna SQL nem endpoint novo

### Auth em persistência

**Source:** rotas `/api/processes/[id]/flowchart/reactflow` já com `requireAuth`  
**Apply to:** Phase 11 não adiciona rotas — apenas campos no blob existente

---

## No Analog Found

| File | Role | Data Flow | Reason |
|------|------|-----------|--------|
| `subflow-richtext-editor.tsx` | component | event-driven | Nenhum uso de Tiptap/ProseMirror no repo — seguir RESEARCH Pattern 3 + UI-SPEC; spike 2h recomendado para undo/BubbleMenu |
| `migrate-reactflow-json.ts` | utility | transform | Planejado Phase 7 — não existe ainda; usar `07-PATTERNS.md` |
| `use-flow-clipboard.ts` | hook | event-driven | Planejado Phase 7 — não existe ainda; listener pattern de `use-flow-draft.ts` |
| `flow-clipboard.ts` | utility | transform | Planejado Phase 7 — extrair de `duplicateNode` flat |

---

## Metadata

**Analog search scope:** `src/lib/flowchart/`, `src/components/processes/flowchart/editor/`, `src/types/flowchart.ts`, `src/hooks/`, `src/app/globals.css`, `package.json`, `.planning/phases/07-funda-o-do-editor-interativo/07-PATTERNS.md`  
**Files scanned:** ~28  
**Pattern extraction date:** 2026-06-23

**Estado atual do codebase relevante:**
- `subprocess-node.tsx` é wrapper trivial de `NodeFrame` (9 linhas) — refatoração total
- `richtextContent` e `parentId` já tipados parcialmente em `flowchart.ts`
- `extent` **ausente** nos tipos e mappers
- Tiptap **não instalado** em `package.json`
- `handleNodeDragStop` só trata swimlane/lanes — subflow é ramo novo em `layoutMode === "flow"`

---

## PATTERN MAPPING COMPLETE

**Phase:** 11 — Subflows e Richtext  
**Files classified:** 14  
**Analogs found:** 12 / 14

### Coverage

- Files with exact analog: 7
- Files with role-match analog: 5
- Files with no analog: 2 (+ 2 Phase 7 pendentes documentados)

### Key Patterns Identified

- Subflows = API nativa RF v12 (`parentId` + `extent: "parent"`) — mappers em `canvas.tsx` já fazem metade do trabalho para lanes; estender com guards `layoutMode === "flow"`.
- `subprocess-node.tsx` deve seguir `lane-node.tsx` (container custom) + `node-frame.tsx` (resizer, toolbar, WYSIWYG) — **não** `NodeFrame` pequeno.
- Lógica testável em `subflow-utils.ts` no estilo `layout-dagre.ts` — hit-test, ordenação pai→filho, clone subárvore, descendentes para delete.
- Tiptap inline isola eventos com `nodrag nopan nokey`; canvas ignora `.ProseMirror` em Delete/undo.
- `semantic-diff` deve incluir `richtextContent` na assinatura semântica.
- Autosave existente absorve HTML; Mermaid continua `[[label]]` flat — documentar limitação.

### File Created

`.planning/phases/11-subflows-e-richtext/11-PATTERNS.md`

### Ready for Planning

Pattern mapping complete. Planner can now reference analog patterns in PLAN.md files.
