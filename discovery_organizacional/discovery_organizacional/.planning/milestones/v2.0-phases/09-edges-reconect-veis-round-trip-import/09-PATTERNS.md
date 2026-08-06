# Phase 9: Edges Reconectáveis + Round-Trip Import - Pattern Map

**Mapped:** 2026-06-23  
**Files analyzed:** 11  
**Analogs found:** 9 / 11

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `src/components/processes/flowchart/editor/canvas.tsx` | component | event-driven | `src/components/processes/flowchart/editor/canvas.tsx` (onConnect) | exact (self) |
| `src/lib/flowchart/reactflow-edge-serialization.ts` | utility | transform | `src/components/processes/flowchart/editor/canvas.tsx` (`toRfEdges`/`toFlowEdge`) | exact (extract) |
| `src/lib/import/normalize/graph-to-reactflow.ts` | service | transform | `src/lib/import/normalize/graph-to-reactflow.ts` | exact (self) |
| `src/types/flowchart.ts` | model | — | `src/types/flowchart.ts` + `.planning/research/STACK.md` | partial |
| `src/components/processes/flowchart/editor/edge-types/index.ts` | config | — | `src/components/processes/flowchart/editor/node-types/index.ts` | exact |
| `src/components/processes/flowchart/editor/edge-types/editable-edge.tsx` | component | request-response | `src/components/processes/flowchart/editor/edge-types/editable-edge.tsx` | exact (self) |
| `src/lib/flowchart/import-round-trip.test.ts` | test | transform | `src/lib/flowchart/round-trip.test.ts` | role-match |
| `src/lib/import/normalize/graph-to-reactflow.test.ts` | test | transform | `src/lib/import/normalize/graph-to-reactflow.test.ts` | exact (self) |
| `src/lib/flowchart/reconnect-edge.test.ts` | test | transform | `src/lib/flowchart/mark-ai-reviewed.test.ts` | role-match |
| `src/components/processes/flowchart/editor/edge-types/edge-types.test.ts` | test | — | `src/lib/flowchart/mark-ai-reviewed.test.ts` | partial |
| `.cursor/docs/lib/import/normalizer.md` | config (doc) | — | `.cursor/docs/lib/import/normalizer.md` | exact (self) |

## Pattern Assignments

### `src/components/processes/flowchart/editor/canvas.tsx` (component, event-driven)

**Analog:** `src/components/processes/flowchart/editor/canvas.tsx` — handlers de edge existentes + `version-diff-canvas.tsx` (anti-padrão readonly)

**Imports pattern** (lines 12-29, 34):
```typescript
import {
  ReactFlow,
  // ...
  addEdge,
  useEdgesState,
  type Edge,
  type Connection,
} from "@xyflow/react";
import { EDGE_TYPES } from "./edge-types";
```

**onConnect pattern — modelo para onReconnect** (lines 433-452):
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
          data: {
            source: "human",
            kind: "default",
          } satisfies FlowEdgeData,
        },
        eds
      );
    });
  },
  [setEdges]
);
```

**Core reconnect pattern** (novo — espelhar onConnect, usar util RF):
```typescript
import { reconnectEdge } from "@xyflow/react";

const onReconnect = useCallback(
  (oldEdge: Edge, newConnection: Connection) => {
    setEdges((eds) =>
      reconnectEdge(oldEdge, newConnection, eds, {
        shouldReplaceId: false,
      })
    );
    // Phase 7 soft: undoHistory.push após setEdges
  },
  [setEdges]
);
```

**ReactFlow props wiring** (lines 852-882):
```typescript
<ReactFlow
  nodes={nodes}
  edges={edges}
  onNodesChange={handleNodesChange}
  onEdgesChange={handleEdgesChange}
  onConnect={onConnect}
  onReconnect={onReconnect}
  edgesReconnectable
  reconnectRadius={12}
  nodeTypes={NODE_TYPES}
  edgeTypes={EDGE_TYPES}
  // ...
/>
```

**Serialização atual a extrair** (lines 274-282, 991-1049):
```typescript
const currentJson = useMemo<ReactFlowJson>(() => {
  const raw: ReactFlowJson = {
    version: 1,
    nodes: nodes.map(toFlowNode),
    edges: edges.map(toFlowEdge),
  };
  return stripLanes(raw);
}, [nodes, edges]);

function toRfEdges(src: ReactFlowEdge[]): Edge[] { /* lossy — sem markerEnd/handles */ }
function toFlowEdge(e: Edge): ReactFlowEdge { /* lossy — só id/source/target/type/label/animated/data */ }
```

**Readonly anti-pattern** — `version-diff-canvas.tsx` (lines 85-96): não adicionar `onReconnect` em canvases com `nodesConnectable={false}`.

---

### `src/lib/flowchart/reactflow-edge-serialization.ts` (utility, transform)

**Analog:** `src/components/processes/flowchart/editor/canvas.tsx` (funções privadas) + `src/lib/flowchart/mark-ai-reviewed.ts` (lib pura exportada)

**Imports pattern** (mark-ai-reviewed.ts lines 1-5):
```typescript
import type {
  ReactFlowEdge,
  FlowEdgeData,
  ReactFlowEdgeType,
} from "@/types/flowchart";
import type { Edge } from "@xyflow/react";
import { MarkerType } from "@xyflow/react";
```

**Core extract pattern** — origem em canvas (lines 991-1049), expandir pass-through v2:
```typescript
export function toRfEdge(dto: ReactFlowEdge): Edge {
  return {
    id: dto.id,
    source: dto.source,
    target: dto.target,
    sourceHandle: dto.sourceHandle,
    targetHandle: dto.targetHandle,
    type: dto.type,
    label: dto.label,
    animated: dto.animated,
    markerEnd: deserializeMarker(dto.markerEnd) ?? defaultMarkerEnd,
    markerStart: deserializeMarker(dto.markerStart),
    data: dto.data as unknown as Record<string, unknown>,
    labelStyle: { fontSize: 11, fontWeight: 500, fill: "rgb(var(--c-text))" },
    labelBgStyle: { fill: "rgb(var(--c-bg))", fillOpacity: 0.85 },
    labelBgPadding: [4, 2],
    labelBgBorderRadius: 4,
    style:
      dto.data.kind === "exception"
        ? { stroke: "var(--flow-edge-exception)", strokeDasharray: "5 5" }
        : { stroke: "var(--flow-edge-default)" },
  };
}

export function toRfEdges(src: ReactFlowEdge[]): Edge[] {
  return src.map(toRfEdge);
}

export function toFlowEdgeDto(e: Edge): ReactFlowEdge {
  const data = (e.data as FlowEdgeData) ?? { source: "human", kind: "default" };
  return {
    id: e.id,
    source: e.source,
    target: e.target,
    sourceHandle: e.sourceHandle ?? undefined,
    targetHandle: e.targetHandle ?? undefined,
    type: (e.type ?? "smoothstep") as ReactFlowEdgeType,
    label: typeof e.label === "string" ? e.label : undefined,
    animated: Boolean(e.animated),
    markerEnd: serializeMarker(e.markerEnd),
    markerStart: serializeMarker(e.markerStart),
    data,
  };
}
```

**Module design** (mark-ai-reviewed.ts): funções puras, sem React, import `@/types/flowchart` direto (não barrel amplo).

**canvas.tsx após extract** — substituir chamadas:
```typescript
import { toRfEdges, toFlowEdgeDto as toFlowEdge } from "@/lib/flowchart/reactflow-edge-serialization";
```

---

### `src/lib/import/normalize/graph-to-reactflow.ts` (service, transform)

**Analog:** `src/lib/import/normalize/graph-to-reactflow.ts` + `branch-label.ts` (helper co-located)

**Imports pattern** (lines 8-24):
```typescript
import type {
  FlowEdgeData,
  ReactFlowEdge,
  ReactFlowJson,
} from "@/types";
import type { ImportGraph } from "../types";
import { MarkerType } from "@xyflow/react";
import { REGISTERED_EDGE_TYPES } from "@/components/processes/flowchart/editor/edge-types";
// OU constante duplicada em lib se evitar import client→server boundary
```

**Core edge push pattern** (lines 89-114) — estender com v2:
```typescript
edges.push({
  id: edge.id,
  source: edge.source,
  target: edge.target,
  type: "smoothstep",
  label: branchLabel,
  animated: isDashed,
  markerEnd: "arrowclosed", // ou MarkerType.ArrowClosed — alinhar com serializeMarker
  data: edgeData,
});
```

**Return version bump** (lines 123-128):
```typescript
return {
  json: {
    version: 2, // era 1 — coordenar com Phase 7 migrateReactFlowJson
    nodes: layoutResult.nodes,
    edges,
  },
  // ...
};
```

**Warning pattern** (lines 91-93): mensagens pt-BR, `warnings.push(...)`, nunca throw.

---

### `src/types/flowchart.ts` (model)

**Analog:** `src/types/flowchart.ts` (atual) + `.planning/research/STACK.md` (lines 242-296)

**Current ReactFlowEdge** (lines 64-78):
```typescript
export type ReactFlowEdgeType =
  | "smoothstep"
  | "default"
  | "bezier"
  | "straight";

export interface ReactFlowEdge {
  id: string;
  source: string;
  target: string;
  type: ReactFlowEdgeType;
  label?: string;
  animated?: boolean;
  data: FlowEdgeData;
}
```

**Extension pattern** (STACK.md — campos opcionais, backward-compatible):
```typescript
export interface ReactFlowEdge {
  // ...existentes
  sourceHandle?: string;
  targetHandle?: string;
  markerEnd?: string;
  markerStart?: string;
  style?: Record<string, unknown>;
}

export interface ReactFlowJson {
  version: 1 | 2;
  // ...
}
```

**Nota:** Se Phase 7 não executada, Fase 9 deve implementar subset mínimo (markerEnd, handles, version union) — não antecipar `controlPoints` (Fase 10).

---

### `src/components/processes/flowchart/editor/edge-types/index.ts` (config)

**Analog:** `src/components/processes/flowchart/editor/node-types/index.ts`

**Registry pattern** (node-types lines 1-26):
```typescript
/**
 * Registry de nodeTypes para o `<ReactFlow nodeTypes={...} />`.
 * As chaves DEVEM bater com os `FlowNodeType` definidos em src/types/flowchart.ts.
 */
import type { NodeTypes } from "@xyflow/react";

export const NODE_TYPES: NodeTypes = {
  start: StartNode,
  // ...
};
```

**EDGE_TYPES atual** (edge-types lines 1-18) — estender:
```typescript
import type { EdgeTypes } from "@xyflow/react";
import type { ReactFlowEdgeType } from "@/types";
import { EditableEdge } from "./editable-edge";

export const EDGE_TYPES: EdgeTypes = {
  smoothstep: EditableEdge,
  default: EditableEdge,
  bezier: EditableEdge,
  straight: EditableEdge,
};

export const REGISTERED_EDGE_TYPES = Object.keys(
  EDGE_TYPES
) as ReactFlowEdgeType[];
```

**Regra:** novo tipo = arquivo `*-edge.tsx` + uma linha aqui + union em `ReactFlowEdgeType`. Proibido switch em `canvas.tsx`.

---

### `src/components/processes/flowchart/editor/edge-types/editable-edge.tsx` (component)

**Analog:** `src/components/processes/flowchart/editor/edge-types/editable-edge.tsx`

**Imports pattern** (lines 3-10, 28):
```typescript
import {
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  getSmoothStepPath,
  getStraightPath,
  type EdgeProps,
} from "@xyflow/react";
import type { FlowEdgeData, ReactFlowEdgeType } from "@/types";
```

**Marker pass-through já existente** (lines 41-55, 126-132):
```typescript
const {
  id,
  // ...
  markerEnd,
  markerStart,
} = props;

return (
  <>
    <BaseEdge
      id={id}
      path={edgePath}
      style={style}
      markerEnd={markerEnd}
      markerStart={markerStart}
      interactionWidth={20}
    />
```

**Exhaustive switch pattern** (lines 259-277, 280-290):
```typescript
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
```

**Reconnect UX:** não adicionar drag handles custom — RF `EdgeUpdateAnchors` cuida disso quando `onReconnect` está definido. Garantir `pointer-events` na toolbar não bloqueie anchors (RF usa camada separada; `onMouseDown` com `stopPropagation` já presente nos botões).

---

### `src/lib/flowchart/import-round-trip.test.ts` (test, transform)

**Analog:** `src/lib/flowchart/round-trip.test.ts` + `src/lib/flowchart/mark-ai-reviewed.test.ts`

**Test structure** (round-trip.test.ts lines 13-38):
```typescript
import { describe, expect, it } from "vitest";
import sampleFixture from "./__fixtures__/sample-reactflow.json";
import type { ReactFlowJson } from "@/types";

describe("import round-trip SCHM-03", () => {
  it("toRfEdges → toFlowEdge preserva markerEnd e handles", () => {
    const imported: ReactFlowJson = { /* graphToReactFlow output com markerEnd */ };
    const roundTripped = {
      version: imported.version,
      nodes: imported.nodes,
      edges: imported.edges.map((e) => toFlowEdgeDto(toRfEdge(e))),
    };
    expect(roundTripped.edges[0].markerEnd).toBe(imported.edges[0].markerEnd);
  });
});
```

**Fixture inline pattern** (mark-ai-reviewed.test.ts lines 12-37): construir `ReactFlowJson` mínimo no teste sem DB.

**Diferença documentada** (round-trip.test.ts lines 4-11): SCHM-03 ≠ Mermaid round-trip — não assertar `reactFlowToMermaid` aqui.

---

### `src/lib/import/normalize/graph-to-reactflow.test.ts` (test, transform)

**Analog:** `src/lib/import/normalize/graph-to-reactflow.test.ts`

**Existing edge assertion** (lines 48-55):
```typescript
it("edge dashed vira kind exception, animated e smoothstep", () => {
  const { json } = graphToReactFlow(fixture);
  const dashed = json.edges.find((e) => e.id === "e-rhombus-end");
  expect(dashed?.type).toBe("smoothstep");
  expect(dashed?.animated).toBe(true);
  expect(dashed?.data.kind).toBe("exception");
  expect(dashed?.label).toBe("Sim");
});
```

**Novos asserts a adicionar:**
```typescript
it("emite markerEnd e version 2 nas edges importadas", () => {
  const { json } = graphToReactFlow(fixture);
  expect(json.version).toBe(2);
  expect(json.edges.every((e) => e.markerEnd !== undefined)).toBe(true);
});
```

**Mock pattern** (lines 8-16): `vi.mock("@/lib/flowchart/layout-dagre", ...)` — manter em testes que não exercitam layout.

---

### `src/lib/flowchart/reconnect-edge.test.ts` (test, transform)

**Analog:** `src/lib/flowchart/mark-ai-reviewed.test.ts` (estrutura) + API `@xyflow/react` `reconnectEdge`

**Core test pattern:**
```typescript
import { describe, expect, it } from "vitest";
import { reconnectEdge } from "@xyflow/react";
import type { Edge, Connection } from "@xyflow/react";

describe("reconnectEdge Orchestra options", () => {
  it("preserva edge.id com shouldReplaceId: false", () => {
    const edges: Edge[] = [
      { id: "e-stable", source: "a", target: "b", data: { kind: "default" } },
    ];
    const connection: Connection = { source: "a", target: "c" };
    const next = reconnectEdge(edges[0], connection, edges, {
      shouldReplaceId: false,
    });
    expect(next[0].id).toBe("e-stable");
    expect(next[0].target).toBe("c");
  });
});
```

---

### `src/components/processes/flowchart/editor/edge-types/edge-types.test.ts` (test)

**Analog:** `src/lib/flowchart/mark-ai-reviewed.test.ts` (estrutura mínima)

```typescript
import { describe, expect, it } from "vitest";
import { EDGE_TYPES, REGISTERED_EDGE_TYPES } from "./index";

describe("EDGE_TYPES registry", () => {
  it("REGISTERED_EDGE_TYPES alinha chaves de EDGE_TYPES", () => {
    expect(REGISTERED_EDGE_TYPES.sort()).toEqual(
      Object.keys(EDGE_TYPES).sort()
    );
  });
});
```

---

### `.cursor/docs/lib/import/normalizer.md` (doc)

**Analog:** `.cursor/docs/lib/import/normalizer.md`

**Doc header pattern** (lines 1-6):
```markdown
# Import — Normalizer

**Última revisão:** YYYY-MM-DD
**Fontes:** `src/lib/import/normalize/*`, ...
```

**Tabela de campos** (lines 24-31) — estender seção `graph-to-reactflow.ts`:
```markdown
| Campo edge v2 | Detalhe |
|---------------|---------|
| `markerEnd` | Default `arrowclosed` no import |
| `version` | `2` no output do normalizer |
| `sourceHandle` / `targetHandle` | Omitidos no import visual |
```

## Shared Patterns

### React Flow edge state (`useEdgesState`)

**Source:** `src/components/processes/flowchart/editor/canvas.tsx` (lines 193, 433-452, 547-587)  
**Apply to:** `canvas.tsx` (`onReconnect`, `changeEdgeType`, `toggleEdgeKind`)

```typescript
const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(initialEdges);

setEdges((eds) =>
  eds.map((e) => (e.id === edgeId ? { ...e, type: nextType } : e))
);
```

### EditorActionsContext para edges

**Source:** `src/components/processes/flowchart/editor/editor-actions-context.tsx`  
**Apply to:** `editable-edge.tsx` — toolbar chama `changeEdgeType`, `setEdgeLabel`; reconnect **não** passa pelo context (handler direto no ReactFlow).

### Domain lib pura em `src/lib/flowchart/`

**Source:** `src/lib/flowchart/mark-ai-reviewed.ts`  
**Apply to:** `reactflow-edge-serialization.ts`, testes co-located

- Named exports
- `import type` de `@/types/flowchart`
- Sem `"use client"`, sem React

### Normalizer import pipeline

**Source:** `src/lib/import/normalize/graph-to-reactflow.ts` + `import-engine-context.mdc`  
**Apply to:** `graph-to-reactflow.ts` only — **não** alterar extractors

```
ImportGraph → graphToReactFlow → reactFlowToMermaid → persist
```

### Vitest co-located

**Source:** `src/lib/import/normalize/graph-to-reactflow.test.ts`  
**Apply to:** todos os `*.test.ts` novos

- `describe` + `it` + `expect`
- Fixtures JSON em `__fixtures__/`
- `vi.mock` antes de imports quando necessário (hoisting Vitest)

### Readonly canvas exclusion

**Source:** `src/components/processes/flowchart/version-diff-canvas.tsx` (lines 90-92)  
**Apply to:** não habilitar `onReconnect` em diff/readonly

```typescript
nodesConnectable={false}
elementsSelectable={false}
```

## No Analog Found

| File | Role | Data Flow | Reason |
|------|------|-----------|--------|
| `src/types/flowchart.ts` (campos v2) | model | — | Tipos v2 ainda não existem no código; seguir `.planning/research/STACK.md` e coordenar Phase 7 |
| `src/components/processes/flowchart/editor/edge-types/edge-types.test.ts` | test | — | Nenhum teste de registry de node/edge types no repo; usar estrutura `mark-ai-reviewed.test.ts` |

## Metadata

**Analog search scope:** `src/components/processes/flowchart/editor/`, `src/lib/flowchart/`, `src/lib/import/normalize/`, `src/types/`, `.cursor/docs/lib/import/`, `.planning/research/`  
**Files scanned:** ~18  
**Pattern extraction date:** 2026-06-23

## PATTERN MAPPING COMPLETE

**Phase:** 9 — Edges Reconectáveis + Round-Trip Import  
**Files classified:** 11  
**Analogs found:** 9 / 11

### Coverage

- Files with exact analog: 6
- Files with role-match analog: 3
- Files with no analog: 2 (tipos v2 planejados; teste registry sem precedente)

### Key Patterns Identified

- `onReconnect` segue o mesmo `useCallback` + `setEdges` de `onConnect`, mas usa `reconnectEdge(..., { shouldReplaceId: false })` em vez de `addEdge`
- Serialização edge deve ser extraída de `canvas.tsx` para `reactflow-edge-serialization.ts` no estilo de `mark-ai-reviewed.ts` (lib pura testável)
- `EDGE_TYPES` espelha `NODE_TYPES` — registry centralizado; extensão via novo arquivo `*-edge.tsx` + uma linha no index
- `graphToReactFlow` enriquece edges com defaults v2 (`markerEnd`, `version: 2`) sem tocar extractors
- `EditableEdge` já repassa `markerEnd`/`markerStart` ao `BaseEdge` — Fase 9 foca em popular esses campos na serialização/import
- Canvases readonly (`version-diff-canvas`) não recebem `onReconnect`

### File Created

`.planning/phases/09-edges-reconect-veis-round-trip-import/09-PATTERNS.md`

### Ready for Planning

Pattern mapping complete. Planner can now reference analog patterns in PLAN.md files.
