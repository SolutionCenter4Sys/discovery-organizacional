# Phase 18: Normalizer Fidelidade - Pattern Map

**Mapped:** 2026-06-25  
**Files analyzed:** 17  
**Analogs found:** 15 / 17

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `src/lib/import/normalize/apply-import-layout.ts` | utility | transform | `src/lib/flowchart/node-size-fallback.ts` | exact (SSOT target) |
| `src/lib/import/normalize/graph-to-reactflow.ts` | service | transform | `src/lib/import/normalize/graph-to-reactflow.ts` (self) | exact |
| `src/lib/import/normalize/classify-node-type.ts` | utility | transform | `src/lib/import/fidelity/graph-topology.ts` | exact (mirror pair) |
| `src/lib/import/normalize/branch-label.ts` | utility | transform | `src/lib/import/normalize/branch-label.ts` (self) | exact |
| `src/lib/import/normalize/attach-annotations.ts` | utility | transform | `src/lib/import/normalize/branch-label.ts` + `src/lib/import/extractors/pdf-node-utils.ts` | role-match |
| `src/lib/import/extractors/pdf-fusion-merge.ts` | utility | transform | `src/lib/import/extractors/pdf-fusion-merge.ts` (`dropSpuriousNodes`) | exact |
| `src/lib/import/fidelity/graph-topology.ts` | utility | transform | `src/lib/import/normalize/classify-node-type.ts` | exact (mirror pair) |
| `src/lib/import/fidelity/validate-topology.ts` | utility | transform | `src/lib/import/fidelity/validate-topology.ts` (self) | exact |
| `src/lib/import/extractors/pdf-node-utils.ts` | utility | transform | `src/lib/import/extractors/pdf-node-utils.ts` (`overlapArea`) | partial (export overlap) |
| `src/lib/import/normalize/graph-to-reactflow.test.ts` | test | batch | `src/lib/import/normalize/graph-to-reactflow.test.ts` | exact |
| `src/lib/import/normalize/apply-import-layout.test.ts` | test | batch | `src/lib/import/normalize/apply-import-layout.test.ts` | exact |
| `src/lib/import/normalize/classify-node-type.test.ts` | test | batch | `src/lib/import/normalize/classify-node-type.test.ts` | exact |
| `src/lib/import/normalize/branch-label.test.ts` | test | batch | `src/lib/import/normalize/branch-label.test.ts` | exact |
| `src/lib/import/normalize/attach-annotations.test.ts` | test | batch | `src/lib/import/normalize/branch-label.test.ts` | role-match |
| `src/lib/import/extractors/pdf-fusion.test.ts` | test | batch | `src/lib/import/extractors/pdf-fusion.test.ts` | exact |
| `src/lib/import/fidelity/validate-topology.test.ts` | test | batch | `src/lib/import/fidelity/validate-topology.test.ts` | exact |
| `src/lib/import/__fixtures__/gateway-multi.json` | config | transform | `src/lib/import/__fixtures__/gateway-labels.json` | exact |
| `src/lib/import/__fixtures__/ellipse-milestones.json` | config | transform | inline fixtures em `classify-node-type.test.ts` | role-match |

## Pattern Assignments

### `src/lib/import/normalize/apply-import-layout.ts` (utility, transform) — NOR-01

**Analog:** `src/lib/flowchart/node-size-fallback.ts` (SSOT) · remover duplicata local em `apply-import-layout.ts` L61-88

**Imports pattern** (node-size-fallback.ts L1-2):
```typescript
import type { FlowNodeType } from "@/types";
```

**SSOT pattern** (node-size-fallback.ts L22-28):
```typescript
export function nodeSizeFallback(
  type?: FlowNodeType | string
): { width: number; height: number } {
  if (type && type in FALLBACK_SIZE_BY_TYPE) {
    return FALLBACK_SIZE_BY_TYPE[type as FlowNodeType];
  }
  return { width: 180, height: 64 };
}
```

**Core pattern a substituir** (apply-import-layout.ts L61-88 — remover `FALLBACK_SIZE_BY_TYPE` local e lógica bbox→size):
```typescript
const FALLBACK_SIZE_BY_TYPE: Record<
  FlowNodeType,
  { width: number; height: number }
> = {
  // ... duplicata — deletar
};

export function resolveImportNodeSize(
  node: ImportNode,
  type: FlowNodeType
): { width: number; height: number } {
  const fallback = FALLBACK_SIZE_BY_TYPE[type] ?? { width: 180, height: 64 };
  const b = node.bbox;
  if (!b) return fallback;
  if (b.width < MICRO_BBOX_MAX_WIDTH || b.height < MICRO_BBOX_MAX_HEIGHT) {
    return fallback;
  }
  return { width: b.width, height: b.height };
}
```

**Target pattern** (research + node-size-fallback):
```typescript
import { nodeSizeFallback } from "@/lib/flowchart/node-size-fallback";

export function resolveImportNodeSize(
  _node: ImportNode,
  type: FlowNodeType
): { width: number; height: number } {
  return nodeSizeFallback(type);
}
```

**Nota:** `MICRO_BBOX_MAX_*` permanecem para `bboxesUnreliableForPreserve` — só `resolveImportNodeSize` muda.

---

### `src/lib/import/normalize/graph-to-reactflow.ts` (service, transform) — NOR-02, LAY-02 integração

**Analog:** `src/lib/import/normalize/graph-to-reactflow.ts` (orquestrador existente)

**Imports pattern** (graph-to-reactflow.ts L8-26):
```typescript
import { resolveImportLayout, resolveImportNodeSize, type LayoutSource } from "./apply-import-layout";
import { CURRENT_REACTFLOW_JSON_VERSION } from "@/lib/flowchart/migrate-reactflow-json";
import { resolveRegisteredEdgeType } from "@/lib/flowchart/registered-edge-types";
import {
  appendBranchLabelWarnings,
  normalizeBranchLabel,
} from "./branch-label";
import type {
  FlowEdgeData,
  FlowNodeData,
  ReactFlowEdge,
  ReactFlowJson,
  ReactFlowNode,
} from "@/types";
import type { ImportGraph } from "../types";
import {
  classifyGraphNodes,
  getLastClassificationWarnings,
} from "./classify-node-type";
```

**Result interface pattern** (graph-to-reactflow.ts L37-42):
```typescript
export interface GraphToReactFlowResult {
  json: ReactFlowJson;
  warnings: string[];
  layoutSource: LayoutSource;
  bboxCoverage: number;
}
```

**Pipeline orchestration** (graph-to-reactflow.ts L48-55, L119-135):
```typescript
const warnings = [...(graph.warnings ?? [])];
// ...
const typeByNodeId = classifyGraphNodes(graph.nodes, graph.edges);
warnings.push(...getLastClassificationWarnings());
// ...
warnings.push(...appendBranchLabelWarnings(typeByNodeId, edges));
const layoutResult = resolveImportLayout(nodes, edges, graph.nodes, {
  forceDagre: options.applyAutoLayout !== false,
});
warnings.push(...layoutResult.warnings);
```

**Anti-pattern a remover — NOR-02** (graph-to-reactflow.ts L91-96):
```typescript
for (const edge of graph.edges) {
  if (!nodeIds.has(edge.source) || !nodeIds.has(edge.target)) {
    warnings.push(`Aresta ignorada: ${edge.id} — nó de origem ou destino inexistente`);
    continue;
  }
```

**Placeholder pattern** (copiar estilo de node build L61-88 + research NOR-02):
```typescript
import { nodeSizeFallback } from "@/lib/flowchart/node-size-fallback";

// Após nodes.map, antes do loop de edges:
const missingIds = new Set<string>();
for (const edge of graph.edges) {
  if (!nodeIds.has(edge.source)) missingIds.add(edge.source);
  if (!nodeIds.has(edge.target)) missingIds.add(edge.target);
}
for (const id of missingIds) {
  warnings.push(`Nó placeholder criado para referência ausente na extração: "${id}"`);
  nodes.push({
    id,
    type: "action",
    position: { x: 0, y: 0 },
    width: nodeSizeFallback("action").width,
    height: nodeSizeFallback("action").height,
    data: {
      label: `[ausente: ${id}]`.slice(0, 120),
      source: "ai-generated",
      ai_run_id: options.aiRunId,
      ai_model: options.aiModel,
    },
  });
  nodeIds.add(id);
}
// Loop de edges sem continue por nó ausente
```

**LAY-02 hook point:** após edges montadas, antes de `resolveImportLayout`:
```typescript
import { attachAnnotationsToNodes } from "./attach-annotations";
// ...
const annotationResult = attachAnnotationsToNodes(
  graph.annotations ?? [],
  graph.nodes,
  options.frameOrigin
);
warnings.push(...annotationResult.warnings);
// Retornar annotations resolvidas no result (estender GraphToReactFlowResult)
```

**Node data pattern** (graph-to-reactflow.ts L68-73):
```typescript
const data: FlowNodeData = {
  label: node.label.slice(0, 120),
  source: "ai-generated",
  ai_run_id: options.aiRunId,
  ai_model: options.aiModel,
};
```

---

### `src/lib/import/normalize/classify-node-type.ts` (utility, transform) — NOR-04

**Analog:** `src/lib/import/fidelity/graph-topology.ts` (`resolveTerminalNodeIds` espelho D-02)

**Imports pattern** (classify-node-type.ts L5-7):
```typescript
import type { FlowNodeType } from "@/types";
import { computeDegrees } from "../fidelity/graph-topology";
import type { ImportEdge, ImportNode, ImportNodeShape } from "../types";
```

**Exhaustive switch pattern** (classify-node-type.ts L14-37):
```typescript
function shapeToBaseType(shape: ImportNodeShape): ShapeBaseType {
  switch (shape) {
    case "rhombus":
      return "decision";
    // ...
    default: {
      const exhaustive: never = shape;
      void exhaustive;
      return "action";
    }
  }
}
```

**Anti-pattern a remover — NOR-04** (classify-node-type.ts L91-99):
```typescript
if (startCandidates.length >= 2) {
  const sorted = [...startCandidates].sort(
    (a, b) => (a.bbox?.x ?? 0) - (b.bbox?.x ?? 0)
  );
  result.set(sorted[0].id, "start");
  result.set(sorted[sorted.length - 1].id, "end");
  for (let i = 1; i < sorted.length - 1; i++) {
    result.set(sorted[i].id, "end");
  }
}
```

**Regra correta** (manter L104-111 como fallback; end só `out===0 && in>=1`):
```typescript
for (const n of ellipseNodes) {
  if (result.has(n.id)) continue;
  if (getOut(n.id) === 0 && getIn(n.id) >= 1) {
    result.set(n.id, "end");
  } else {
    result.set(n.id, "start");
  }
}
```

**Paralelos in=0:** quando `startCandidates.length >= 2`, só marcar `sorted[0]` como `start`; intermediários ficam para o fallback como `start` (não `end`).

---

### `src/lib/import/normalize/branch-label.ts` (utility, transform) — NOR-03

**Analog:** `src/lib/import/normalize/branch-label.ts` (self)

**Core warning loop** (branch-label.ts L16-52):
```typescript
export function appendBranchLabelWarnings(
  typeByNodeId: Map<string, FlowNodeType>,
  edges: ReactFlowEdge[]
): string[] {
  const warnings: string[] = [];
  const outgoing = new Map<string, ReactFlowEdge[]>();

  for (const edge of edges) {
    const list = outgoing.get(edge.source) ?? [];
    list.push(edge);
    outgoing.set(edge.source, list);
  }

  for (const [nodeId, nodeType] of typeByNodeId) {
    if (nodeType !== "decision") continue;

    const outs = outgoing.get(nodeId) ?? [];
    if (outs.length !== 2) continue; // ← mudar para outs.length < 2
    // ...
  }
  return warnings;
}
```

**Generalização NOR-03** (research):
```typescript
if (outs.length < 2) continue;

const labeled = outs.filter((e) => normalizeBranchLabel(e.label) !== undefined);
const unlabeled = outs.filter((e) => normalizeBranchLabel(e.label) === undefined);

if (labeled.length === 0) {
  warnings.push(
    `Gateway "${nodeId}" com ${outs.length} saídas sem label de ramo capturado na fonte`
  );
  continue;
}
for (const edge of unlabeled) {
  warnings.push(
    `Aresta "${edge.id}" do gateway "${nodeId}" sem label de ramo capturado na fonte`
  );
}
```

**Verbatim label** (branch-label.ts L7-12 — não alterar semântica):
```typescript
export function normalizeBranchLabel(
  raw?: string | null
): string | undefined {
  if (raw == null) return undefined;
  const cleaned = raw.trim().replace(/\s+/g, " ");
  return cleaned.length > 0 ? cleaned : undefined;
}
```

---

### `src/lib/import/normalize/attach-annotations.ts` (utility, transform) — LAY-02 **NOVO**

**Analog:** `src/lib/import/normalize/branch-label.ts` (módulo puro normalize/) + `src/lib/import/extractors/pdf-node-utils.ts` (overlap bbox)

**Module header pattern** (branch-label.ts L1-4):
```typescript
/**
 * Normalização verbatim de labels de ramo em gateways (FID-05, D-08–D-13).
 */
import type { FlowNodeType, ReactFlowEdge } from "@/types";
```

**Overlap utility** (pdf-node-utils.ts L4-11 — exportar ou mover para util compartilhado):
```typescript
function overlapArea(a: ImportBBox, b: ImportBBox): number {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.width, b.x + b.width);
  const y2 = Math.min(a.y + a.height, b.y + b.height);
  if (x2 <= x || y2 <= y) return 0;
  return (x2 - x) * (y2 - y);
}
```

**Centroid tie-break** (padrão de `svg-connectors.ts` L47-54 — distância a bbox):
```typescript
function distanceToBbox(
  point: { x: number; y: number },
  bbox: ImportBBox
): number {
  const cx = Math.min(Math.max(point.x, bbox.x), bbox.x + bbox.width);
  const cy = Math.min(Math.max(point.y, bbox.y), bbox.y + bbox.height);
  return Math.hypot(point.x - cx, point.y - cy);
}
```

**Return shape sugerido** (espelhar `appendBranchLabelWarnings`):
```typescript
export interface AttachAnnotationsResult {
  annotations: ImportAnnotation[]; // com attachToNodeId preenchido
  warnings: string[];
}

export function attachAnnotationsToNodes(
  annotations: ImportAnnotation[],
  nodes: ImportNode[],
  frameOrigin?: { x: number; y: number }
): AttachAnnotationsResult {
  const warnings: string[] = [];
  // Respeitar attachToNodeId já definido pelo extrator
  // Para cada anotação sem attach: max overlapArea; empate → menor distância centróide
  // overlap zero → warnings.push("Anotação sem card pai próximo")
  return { annotations: resolved, warnings };
}
```

**Bloqueio:** `ImportAnnotation` ainda ausente em `types.ts` — Wave 0 depende Phase 16.

---

### `src/lib/import/extractors/pdf-fusion-merge.ts` (utility, transform) — NOR-05

**Analog:** `src/lib/import/extractors/pdf-fusion-merge.ts` (`dropSpuriousNodes` L228-245)

**Function doc pattern** (pdf-fusion-merge.ts L224-227):
```typescript
/**
 * Remove nós espúrios (rótulo vazio/curto ou em stoplist de ícone) após a fusão
 * e descarta arestas que referenciem nós removidos.
 */
```

**Anti-pattern atual** (pdf-fusion-merge.ts L234-239):
```typescript
const nodes = graph.nodes.filter((n) => {
  const l = (n.label || "").trim();
  if (l.length < 3) return false;
  if (stop.has(fold(l))) return false;
  keep.add(n.id);
  return true;
});
```

**Target pattern NOR-05** (research — preservar rhombus vazio e nós conectados):
```typescript
const nodeIdSet = new Set(graph.nodes.map((n) => n.id));
const incident = new Set<string>();
for (const e of graph.edges) {
  incident.add(e.source);
  incident.add(e.target);
}
const nodes = graph.nodes.filter((n) => {
  const l = (n.label || "").trim();
  if (n.shape === "rhombus") return true;
  if (incident.has(n.id)) return true;
  if (l.length === 0) return false;
  if (stop.has(fold(l))) return false;
  return true;
});
const keep = new Set(nodes.map((n) => n.id));
const edges = graph.edges.filter(
  (e) => keep.has(e.source) && keep.has(e.target)
);
return { ...graph, nodes, edges };
```

---

### `src/lib/import/fidelity/graph-topology.ts` (utility, transform) — NOR-04 espelho

**Analog:** `src/lib/import/normalize/classify-node-type.ts` (`resolveEllipseTypes`)

**Mirror comment** (graph-topology.ts L22-25):
```typescript
/**
 * Resolve IDs de nós ellipse classificados como start/end pela topologia do grafo.
 * Espelha a heurística de resolveEllipseTypes em classify-node-type.ts (D-02).
 */
```

**Anti-pattern idêntico a remover** (graph-topology.ts L64-72):
```typescript
if (startCandidates.length >= 2) {
  const sorted = [...startCandidates].sort(
    (a, b) => (a.bbox?.x ?? 0) - (b.bbox?.x ?? 0)
  );
  startIds.add(sorted[0].id);
  endIds.add(sorted[sorted.length - 1].id);
  for (let i = 1; i < sorted.length - 1; i++) {
    endIds.add(sorted[i].id);
  }
}
```

**Regra:** aplicar a mesma correção de `classify-node-type.ts` — manter paridade D-02.

---

### `src/lib/import/fidelity/validate-topology.ts` (utility, transform) — NOR-03

**Analog:** `src/lib/import/fidelity/validate-topology.ts` (self)

**Human-first invariant** (validate-topology.ts L13-16):
```typescript
/**
 * Checagens BPM sobre ImportGraph bruto (VAL-01).
 * Human-first: nunca bloqueia importação — apenas emite warnings para o analista.
 */
```

**Anti-pattern gateway binário** (validate-topology.ts L60-70):
```typescript
for (const node of nodes) {
  if (node.shape !== "rhombus") continue;
  const out = outDegree.get(node.id) ?? 0;
  if (out !== 2) {
    warnings.push({
      code: "DECISION_WRONG_OUT_DEGREE",
      severity: "warning",
      message: `Decisão deve ter exatamente 2 saídas (encontrado ${out})`,
      nodeId: node.id,
    });
  }
}
```

**Relaxamento sugerido:** warning apenas se `out === 0` (sem saídas), ou remover bloco inteiro se NOR-03 cobre no normalizer.

---

### Test files

#### `graph-to-reactflow.test.ts` — NOR-01, NOR-02

**Analog:** `src/lib/import/normalize/graph-to-reactflow.test.ts`

**Vitest + dagre mock** (graph-to-reactflow.test.ts L1-16):
```typescript
import { describe, expect, it, vi } from "vitest";
import sampleFixture from "../__fixtures__/sample-import-graph.json";
import type { ImportGraph } from "../types";
import { graphToReactFlow } from "./graph-to-reactflow";

vi.mock("@/lib/flowchart/layout-dagre", () => ({
  applyDagreLayout: vi.fn(
    <T extends { position: { x: number; y: number } }>(nodes: T[]) =>
      nodes.map((n, i) => ({
        ...n,
        position: { x: i * 200, y: 0 },
      }))
  ),
}));
```

**Teste legado a inverter — NOR-02** (graph-to-reactflow.test.ts L100-109):
```typescript
it("filtra aresta órfã e emite warning pt-BR", () => {
  const graph: ImportGraph = {
    nodes: [{ id: "a", label: "A", shape: "rectangle" }],
    edges: [{ id: "orphan", source: "missing", target: "a" }],
  };
  const { json, warnings } = graphToReactFlow(graph);
  expect(json.edges).toHaveLength(0);
  expect(warnings.some((w) => /Aresta ignorada.*orphan/i.test(w))).toBe(true);
});
```

**Substituir por:** `json.edges` length 1; placeholder node `missing`; warning `/placeholder|ausente/i`.

**NOR-01 — atualizar** (graph-to-reactflow.test.ts L57-73):
```typescript
import { nodeSizeFallback } from "@/lib/flowchart/node-size-fallback";
// position do bbox preservada; width/height === nodeSizeFallback("action")
expect(json.nodes[0].width).toBe(nodeSizeFallback("action").width);
expect(json.nodes[0].height).toBe(nodeSizeFallback("action").height);
```

#### `apply-import-layout.test.ts` — NOR-01

**Analog:** `src/lib/import/normalize/apply-import-layout.test.ts`

**Helper builders** (apply-import-layout.test.ts L22-44):
```typescript
function buildNodesFromGraph(graph: ImportGraph): ReactFlowNode[] {
  return graph.nodes.map((node) => ({
    id: node.id,
    type: "action" as const,
    position: { x: node.bbox?.x ?? 0, y: node.bbox?.y ?? 0 },
    width: node.bbox?.width ?? 200,
    height: node.bbox?.height ?? 80,
    data: { label: node.label, source: "ai-generated" as const },
  }));
}
```

**Adicionar:** `describe("resolveImportNodeSize")` com assert `nodeSizeFallback(type)` para cada `FlowNodeType` relevante.

#### `classify-node-type.test.ts` — NOR-04

**Analog:** `src/lib/import/normalize/classify-node-type.test.ts`

**Fixture helpers** (classify-node-type.test.ts L8-19):
```typescript
function importNode(
  id: string,
  shape: ImportNodeShape,
  label: string,
  bbox?: ImportBBox
): ImportNode {
  return { id, shape, label, ...(bbox ? { bbox } : {}) };
}

function edge(id: string, source: string, target: string): ImportEdge {
  return { id, source, target };
}
```

**Caso NOR-04** (research — elipse intermediária in>0 out>0):
```typescript
const types = classifyGraphNodes(nodes, edges);
expect(types.get("m1")).toBe("start");
expect(types.get("m2")).not.toBe("end");
```

#### `branch-label.test.ts` — NOR-03

**Analog:** `src/lib/import/normalize/branch-label.test.ts`

**Gateway edge factory** (branch-label.test.ts L30-38):
```typescript
function edge(id: string, source: string, target: string, label?: string): ReactFlowEdge {
  return {
    id,
    source,
    target,
    type: "smoothstep",
    label,
    data: { source: "ai-generated", label },
  };
}
```

**Adicionar:** gateway com 3 saídas + labels verbatim; zero warnings quando todas rotuladas.

#### `attach-annotations.test.ts` — LAY-02 **NOVO**

**Analog:** `src/lib/import/normalize/branch-label.test.ts`

**Estrutura mínima:**
```typescript
import { describe, expect, it } from "vitest";
import { attachAnnotationsToNodes } from "./attach-annotations";

describe("attachAnnotationsToNodes", () => {
  it("associa anotação ao nó com maior overlap de bbox", () => { /* ... */ });
  it("emite warning quando nenhum nó tem overlap", () => { /* ... */ });
  it("preserva attachToNodeId já definido pelo extrator", () => { /* ... */ });
});
```

#### `pdf-fusion.test.ts` — NOR-05

**Analog:** `src/lib/import/extractors/pdf-fusion.test.ts`

**Caso legado a reescrever** (pdf-fusion.test.ts L99-115):
```typescript
describe("dropSpuriousNodes", () => {
  it("remove nós vazios/ícone e descarta arestas órfãs", () => {
    const graph: ImportGraph = {
      nodes: [
        { id: "a", label: "Account Plan", shape: "ellipse" },
        { id: "b", label: "Material", shape: "rectangle" },
        { id: "c", label: "", shape: "unknown" },
      ],
      // ...
    };
    const out = dropSpuriousNodes(graph);
    expect(out.nodes.map((n) => n.id)).toEqual(["a"]);
  });
});
```

**Substituir por:** rhombus vazio preservado; nó conectado com label curto preservado; ícone na stoplist removido.

#### `validate-topology.test.ts` — NOR-03 opcional

**Analog:** `src/lib/import/fidelity/validate-topology.test.ts`

**Fixture load pattern** (validate-topology.test.ts L21-25):
```typescript
function loadFixture(name: string): ImportGraph {
  return JSON.parse(
    readFileSync(join(__dirname, "../__fixtures__/invalid-graphs", name), "utf-8")
  ) as ImportGraph;
}
```

**Adicionar:** rhombus com 3 saídas não gera `DECISION_WRONG_OUT_DEGREE`.

#### Fixtures JSON

**Analog:** `src/lib/import/__fixtures__/gateway-labels.json`

**Estrutura multi-variante** (gateway-labels.json L1-14):
```json
{
  "zeroLabels": {
    "nodes": [ /* ... */ ],
    "edges": [ /* ... */ ]
  }
}
```

**Novos arquivos:**
- `gateway-multi.json` — gateway 3+ saídas (prospecção Account Plan)
- `ellipse-milestones.json` — cadeia m1 → act → m2 com elipses intermediárias

---

## Shared Patterns

### Domínio puro (sem React/DB/fetch)

**Source:** `src/lib/import/types.ts` L1-9  
**Apply to:** Todos os módulos em `normalize/`, `fidelity/`, `extractors/pdf-fusion-merge.ts`

```typescript
/**
 * Contrato ImportGraph — domínio puro entre extractores visuais e o normalizer.
 *
 * Modela a estrutura intermediária produzida por Miro API, parser SVG ou visão
 * antes da conversão para ReactFlowJson. Sem React, sem DB.
 */
```

### Warnings pt-BR acumulados

**Source:** `src/lib/import/normalize/graph-to-reactflow.ts` L48, L119  
**Apply to:** `graph-to-reactflow.ts`, `branch-label.ts`, `attach-annotations.ts`, `dropSpuriousNodes` callers

```typescript
const warnings = [...(graph.warnings ?? [])];
// ... push em cada estágio
warnings.push(...appendBranchLabelWarnings(typeByNodeId, edges));
```

### Geometry-first classification

**Source:** `.cursor/rules/import-engine-context.mdc` + `classify-node-type.ts` L40-50  
**Apply to:** `classify-node-type.ts` — nunca usar label para action/decision

```typescript
export function classifyShapeToFlowType(
  shape: ImportNodeShape,
  _label: string
): FlowNodeType {
  const base = shapeToBaseType(shape);
  if (base === TERMINAL) return "start";
  return base;
}
```

### Espelho classify ↔ graph-topology (D-02)

**Source:** `graph-topology.ts` L22-25  
**Apply to:** Qualquer mudança em `resolveEllipseTypes` **deve** espelhar em `resolveTerminalNodeIds`

### SSOT dimensões editor

**Source:** `src/lib/flowchart/node-size-fallback.ts`  
**Apply to:** `resolveImportNodeSize`, placeholders NOR-02, testes NOR-01

```typescript
import { nodeSizeFallback } from "@/lib/flowchart/node-size-fallback";
```

### Vitest conventions

**Source:** `src/lib/import/normalize/graph-to-reactflow.test.ts`  
**Apply to:** Todos os `*.test.ts` da fase

- `vi.mock` de `layout-dagre` antes dos imports quando testar layout
- Fixtures JSON importados como `import fixture from "../__fixtures__/..."`
- Helpers `importNode` / `edge` locais no arquivo de teste
- Mensagens de assert em pt-BR via regex (`/sem label de ramo/i`)

### Pipeline unidirecional

**Source:** `src/lib/import/import-engine.ts` L4  
**Apply to:** Não adicionar `mermaidToReactFlow` no caminho visual; Mermaid só downstream

```typescript
 * Caminho visual: extractors Fase 2/3 → validateTopology → graphToReactFlow → reactFlowToMermaid.
```

### Auth

N/A — Phase 18 é domínio puro + testes unitários; sem rotas API novas.

---

## No Analog Found

| File | Role | Data Flow | Reason |
|------|------|-----------|--------|
| `src/lib/import/types.ts` (`ImportAnnotation`) | model | transform | Planejado na Phase 16; bloqueia LAY-02 até merge |
| `src/lib/import/normalize/attach-annotations.ts` | utility | transform | Módulo novo; compor padrões de `branch-label.ts` + `overlapArea` |

---

## Metadata

**Analog search scope:** `src/lib/import/normalize/`, `src/lib/import/extractors/`, `src/lib/import/fidelity/`, `src/lib/flowchart/node-size-fallback.ts`, `src/lib/import/__fixtures__/`  
**Files scanned:** ~25  
**Pattern extraction date:** 2026-06-25
