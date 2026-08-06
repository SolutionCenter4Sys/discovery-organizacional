# Phase 17: Extractor Contextual - Pattern Map

**Mapped:** 2026-06-25
**Files analyzed:** 8
**Analogs found:** 7 / 8

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `src/lib/import/extractors/pdf-fusion-segregate.ts` | utility | transform | `src/lib/import/extractors/pdf-fusion-merge.ts` | exact |
| `src/lib/import/extractors/pdf-fusion.ts` | service (orchestrator) | file-I/O + transform | `src/lib/import/extractors/pdf-fusion.ts` | exact (self-extend) |
| `src/lib/import/extractors/pdf-fusion-merge.ts` | utility | transform | `src/lib/import/extractors/pdf-fusion-merge.ts` | exact (self-modify) |
| `src/lib/import/types.ts` | model | transform | `src/lib/import/types.ts` + spike 005 draft | role-match |
| `src/lib/import/extractors/pdf-fusion-segregate.test.ts` | test | transform | `src/lib/import/extractors/pdf-fusion.test.ts` | exact |
| `src/lib/import/extractors/pdf-fusion.test.ts` | test | transform | `src/lib/import/extractors/pdf-fusion.test.ts` | exact (self-extend) |
| `src/lib/import/__fixtures__/pdf-fusion-segregate-spans.json` | config | transform | `src/lib/import/__fixtures__/vision-llm-response-mock.json` | role-match |
| `.cursor/docs/lib/import/extractors-vision.md` | config (docs) | — | `.cursor/docs/lib/import/extractors-vision.md` | exact |

## Pattern Assignments

### `src/lib/import/extractors/pdf-fusion-segregate.ts` (utility, transform)

**Analog:** `src/lib/import/extractors/pdf-fusion-merge.ts` (pure domain, sem IO) + `src/lib/import/extractors/pdf-page-context.ts` (`assignTextsToBbox` / span-in-bbox)

**Module header** (pdf-fusion-merge.ts L1-8):
```typescript
/**
 * Fusão pura (sem IO): visão (topologia + formas) × spans PyMuPDF (grafia exata).
 *
 * Modelos de visão localizam mal em pixels, então NÃO casamos por coordenada.
 * Em vez disso casamos por SIMILARIDADE TEXTUAL: cada rótulo lido pela visão é
 * comparado às frases-título extraídas da camada nativa do PDF e substituído
 * pela grafia literal mais próxima. Também unimos grafos de recortes (strips).
 */
```

**Imports pattern** (pdf-fusion-merge.ts L9-10, pdf-pymupdf-spans.ts L7-13):
```typescript
import type { ImportBBox, ImportAnnotation, ImportGraph } from "../types";
import type { PdfTextSpan } from "./pdf-pymupdf-spans";
import { buildTitleCandidates } from "./pdf-fusion-merge";
```

**Result interface** (espelhar `FusionResult` em pdf-fusion-merge.ts L17-22):
```typescript
export interface SegregationResult {
  graph: ImportGraph;
  warnings: string[];
}
```

**Reutilizar candidatos a título** (pdf-fusion-merge.ts L62-112 — `buildTitleCandidates` já exportado):
```typescript
export function buildTitleCandidates(spans: PdfTextSpan[]): string[] {
  const short = spans.filter((s) => !isNoiseText(s.text) && s.text.length <= 28);
  // ... clustering 2D, banda superior minY + 5pt ...
  return [...cands];
}
```

**Heurística `isAnnotationText`** (research Pattern 1 — novo, mas alinhado a `isNoiseText` em pdf-fusion-merge.ts L24-33):
```typescript
// pdf-fusion-merge.ts L24-33 — citações são noise para TÍTULO, não para descarte global
function isNoiseText(t: string): boolean {
  return (
    /^documento interno$/i.test(t) ||
    /^\d+\.\d+\s*\|\s*v[\d.]+/i.test(t) ||
    /^["“]/.test(t) ||
    /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(t) ||
    t.length <= 1
  );
}
```

**Span dentro de bbox de nó** (pdf-page-context.ts L331-342 — centro do span dentro do card):
```typescript
export function assignTextsToBboxes(texts: TextRun[], bboxes: ImportBBox[]): string[] {
  return bboxes.map((bbox) => {
    const inside = texts.filter((t) => {
      const cx = t.x + t.width / 2;
      const cy = t.y + t.height / 2;
      return (
        cx >= bbox.x - 2 &&
        cx <= bbox.x + bbox.width + 2 &&
        cy >= bbox.y - 2 &&
        cy <= bbox.y + bbox.height + 2
      );
    });
    // ...
  });
}
```

Adaptar para `PdfTextSpan` (`x`, `y`, `x1`, `y1`) com tolerância ±2pt — mesmo padrão de `pdf-node-utils.ts` L62-72.

**Core segregação** (research + banda título de buildTitleCandidates L100-109):
```typescript
export function segregateContextualTexts(
  graph: ImportGraph,
  spans: PdfTextSpan[]
): SegregationResult {
  const warnings: string[] = [];
  const titleCandidates = new Set(
    buildTitleCandidates(spans).map((t) => fold(t))
  );
  const annotations: ImportAnnotation[] = [];
  // por nó com bbox: spans inside → title band (y - minY <= 5) vs annotation
  // demote/remove nós cujo label inteiro é texto contextual
  // warnings pt-BR: "Segregação contextual: N anotação(ões) extraída(s); ..."
  return {
    graph: { ...graph, nodes, annotations },
    warnings,
  };
}
```

**Demote nós-contexto** (inverso de `addOrphanTextNodes` em pdf-node-utils.ts L54-102 — lá adiciona órfãos como nós; aqui remove nós que são só contexto):
```typescript
// pdf-node-utils.ts L89-92 — overlap para decidir pertencimento espacial
const overlapsExisting = existingNodes.some(
  (n) => n.bbox && overlapArea(n.bbox, bbox) > bbox.width * bbox.height * 0.45
);
```

**Error handling:** não lançar — retornar grafo parcial + `warnings[]` (anti-pattern research: bloquear editor). Sem `try/catch` interno; falhas de spans já tratadas no orquestrador.

**Exports públicos sugeridos:** `segregateContextualTexts`, `isAnnotationText`, `inferAnnotationKind`, `SegregationResult`. Manter `fold`/`isNoiseText` privados em merge ou exportar `fold` se segregate precisar do mesmo normalizador.

---

### `src/lib/import/extractors/pdf-fusion.ts` (service/orchestrator, file-I/O + transform)

**Analog:** `src/lib/import/extractors/pdf-fusion.ts` (estender pipeline existente)

**Imports pattern** (pdf-fusion.ts L9-22):
```typescript
import type { ImportGraph } from "../types";
import type { VisionExtractResult } from "./image-vision";
import {
  dropSpuriousNodes,
  fuseLabelsByText,
  mergeStripGraphs,
} from "./pdf-fusion-merge";
import { segregateContextualTexts } from "./pdf-fusion-segregate";
import { llmOutputToImportGraph } from "./post-process";
import {
  extractPdfSpansWithPyMuPDF,
  isPyMuPdfAvailable,
} from "./pdf-pymupdf-spans";
```

**Runtime + buffer guard** (pdf-fusion.ts L24-48):
```typescript
const MAX_BUFFER_BYTES = 20 * 1024 * 1024;

export async function extractGraphFromPdfFusion(
  buffer: Buffer,
  fileName?: string
): Promise<VisionExtractResult> {
  if (!buffer || buffer.length === 0) {
    return { ok: false, error: "Buffer de PDF vazio." };
  }
  if (buffer.length > MAX_BUFFER_BYTES) {
    return { ok: false, error: "PDF excede o limite de 20 MB — reduza o arquivo antes de importar." };
  }
```

**Pipeline strips → visão → merge** (pdf-fusion.ts L67-96):
```typescript
let graph = mergeStripGraphs(stripGraphs, image);
graph.method = "pdf-fusion";
const warnings: string[] = [];
```

**Encadeamento alvo pós-fusão** (pdf-fusion.ts L99-113 + research):
```typescript
const spansResult = await extractPdfSpansWithPyMuPDF(buffer);
if (isPyMuPdfAvailable(spansResult) && spansResult?.spans) {
  const fused = fuseLabelsByText(graph, spansResult.spans);
  graph = fused.graph;
  warnings.push(
    `Fusão visão×texto: ${fused.correctedLabels} rótulo(s) corrigido(s) por grafia nativa (${fused.matchedNodes}/${graph.nodes.length} nós casados).`
  );

  const seg = segregateContextualTexts(graph, spansResult.spans);
  graph = seg.graph;
  warnings.push(...seg.warnings);
} else {
  warnings.push(
    "PyMuPDF indisponível — rótulos vieram apenas da leitura visual (grafia pode variar)."
  );
  warnings.push("PyMuPDF indisponível — segregação contextual limitada.");
}

graph = dropSpuriousNodes(graph);
graph.warnings = [...(graph.warnings ?? []), ...warnings];
```

**Ordem invariante:** `fuseLabelsByText` → `segregateContextualTexts` → `dropSpuriousNodes` (segregação antes da limpeza para não perder rhombus vazio que segregação preserva).

**Return pattern** (pdf-fusion.ts L122-126):
```typescript
if (graph.nodes.length === 0) {
  return { ok: false, error: "Fusão não produziu nós válidos." };
}
return { ok: true, graph };
```

---

### `src/lib/import/extractors/pdf-fusion-merge.ts` (utility, transform)

**Analog:** `src/lib/import/extractors/pdf-fusion-merge.ts` (modificar funções existentes)

**`fuseLabelsByText` — manter inalterado** (pdf-fusion-merge.ts L118-165):
```typescript
export function fuseLabelsByText(
  graph: ImportGraph,
  spans: PdfTextSpan[],
  opts: { threshold?: number } = {}
): FusionResult {
  const threshold = opts.threshold ?? 0.6;
  const candidates = buildTitleCandidates(spans);
  // ... Dice ≥ threshold, empate por candidato mais curto ...
  return {
    graph: { ...graph, nodes },
    correctedLabels,
    matchedNodes,
    candidates: candidates.length,
  };
}
```

**`dropSpuriousNodes` — ajuste IMP-03** (atual L228-245 vs. alvo):

Atual (remove rhombus vazio — bloqueia IMP-03):
```typescript
export function dropSpuriousNodes(
  graph: ImportGraph,
  stoplist: string[] = ["material", "parceiros"]
): ImportGraph {
  const stop = new Set(stoplist.map((s) => fold(s)));
  const keep = new Set<string>();
  const nodes = graph.nodes.filter((n) => {
    const l = (n.label || "").trim();
    if (l.length < 3) return false;
    if (stop.has(fold(l))) return false;
    keep.add(n.id);
    return true;
  });
```

Alvo Fase 17 (exceção `rhombus` — research Pitfall 1):
```typescript
const nodes = graph.nodes.filter((n) => {
  const l = (n.label || "").trim();
  if (n.shape === "rhombus") {
    keep.add(n.id);
    return true;
  }
  if (l.length < 3) return false;
  if (stop.has(fold(l))) return false;
  keep.add(n.id);
  return true;
});
```

**IMP-05 (opcional nesta fase):** `mergeStripGraphs` dedup L181-185 usa OR entre proximidade e label — research recomenda exigir **ambos** para colapsar prospecções distintas. Se ajustar:
```typescript
const dup = nodes.find(
  (m) =>
    (cx >= 0 &&
      Math.hypot(m._cx - cx, m._cy - cy) < 0.03 &&
      norm(m.label) !== "" &&
      norm(m.label) === norm(n.label)) ||
    (norm(m.label) !== "" && norm(m.label) === norm(n.label) && cx < 0)
);
```

**Exportar helpers (discrição planner):** considerar exportar `fold` para segregate evitar duplicação; `isNoiseText` pode permanecer privado se segregate define `isAnnotationText` separado.

---

### `src/lib/import/types.ts` (model — dependência Phase 16)

**Analog:** `src/lib/import/types.ts` (estrutura atual) + `.planning/spikes/005-layered-bpmn-import/README.md` L100-115

**Estado atual ImportGraph** (types.ts L62-76):
```typescript
export interface ImportGraph {
  nodes: ImportNode[];
  edges: ImportEdge[];
  method?:
    | "miro-api"
    | "svg-parser"
    | "pdf-text"
    | "pdf-vector"
    | "pdf-fusion"
    | "vision"
    | "mock";
  warnings?: string[];
}
```

**Alvo Phase 16 (bloqueante — spike 005 + ROADMAP Phase 16):**
```typescript
export interface ImportAnnotation {
  id: string;
  text: string;
  bbox?: ImportBBox;
  kind: "comment" | "legend" | "metadata" | "sticky";
  attachToNodeId?: string;
}

export interface ImportGraph {
  nodes: ImportNode[];
  edges: ImportEdge[];
  annotations?: ImportAnnotation[];
  // ... method, warnings inalterados
}
```

**Padrão de tipo de domínio** (types.ts L33-39, L41-52):
```typescript
export interface ImportBBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ImportNode {
  id: string;
  label: string;
  shape: ImportNodeShape;
  bbox?: ImportBBox;
  // ...
}
```

**Regra:** Phase 17 **importa** `ImportAnnotation` de `../types` — não redefine localmente (research Pitfall 4). Se Phase 16 não executada, stub mínimo idêntico ao spike antes de segregate.

**`spanToImportBBox` helper** (novo em segregate ou types-adjacent):
```typescript
function spanToImportBBox(s: PdfTextSpan): ImportBBox {
  return {
    x: s.x,
    y: s.y,
    width: Math.max(s.x1 - s.x, 1),
    height: Math.max(s.y1 - s.y, 1),
  };
}
```

---

### `src/lib/import/extractors/pdf-fusion-segregate.test.ts` (test, transform)

**Analog:** `src/lib/import/extractors/pdf-fusion.test.ts`

**Imports + span helper** (pdf-fusion.test.ts L1-14):
```typescript
import { describe, expect, it } from "vitest";
import type { ImportGraph } from "../types";
import type { PdfTextSpan } from "./pdf-pymupdf-spans";
import { segregateContextualTexts, isAnnotationText } from "./pdf-fusion-segregate";

function span(text: string, x: number, y: number, w = 10, h = 1.4): PdfTextSpan {
  return { x, y, x1: x + w, y1: y + h, text };
}
```

**Fixture de citação** (pdf-fusion.test.ts L24-37 — citação não é candidato a título):
```typescript
const spans = [
  span("Ações de Plano de Conta", 87, 72, 14),
  span('"Citação longa de autor famoso aqui"', 90, 95, 40),
];
```

**Casos obrigatórios (research Test Map):**
- `isAnnotationText` — aspas, bullets, length > 55, SLA/métrica
- `segregateContextualTexts` — citação dentro de bbox de card → `annotations[]`, não `nodes`
- `graph.warnings` contém substring `"Segregação"`
- shape preservado pós-segregação (IMP-04)
- nó com label = citação longa removido do grafo, annotation criada (LAY-01)

**Warnings pattern** (post-process.test.ts L46-50):
```typescript
expect(graph.warnings).toContain(
  "Nó n-sticky: label não identificado na imagem"
);
```

---

### `src/lib/import/extractors/pdf-fusion.test.ts` (test, transform — estender)

**Analog:** `src/lib/import/extractors/pdf-fusion.test.ts` L99-115

**Caso IMP-03 a adicionar** (research Pitfall 1 — hoje falha):
```typescript
describe("dropSpuriousNodes", () => {
  it("preserva rhombus com label vazio (IMP-03)", () => {
    const graph: ImportGraph = {
      nodes: [
        { id: "a", label: "Account Plan", shape: "ellipse" },
        { id: "gw", label: "", shape: "rhombus" },
        { id: "c", label: "", shape: "unknown" },
      ],
      edges: [{ id: "e1", source: "a", target: "gw" }],
    };
    const out = dropSpuriousNodes(graph);
    expect(out.nodes.map((n) => n.id)).toContain("gw");
    expect(out.nodes.map((n) => n.id)).not.toContain("c");
    expect(out.edges).toHaveLength(1);
  });
});
```

---

### `src/lib/import/__fixtures__/pdf-fusion-segregate-spans.json` (config)

**Analog:** `src/lib/import/__fixtures__/vision-llm-response-mock.json` + spans shape de `PdfPyMuPdfSpansResult`

**Estrutura:**
```json
{
  "spans": [
    { "x": 87, "y": 72, "x1": 101, "y1": 73.4, "text": "Ações de Plano de Conta" },
    { "x": 90, "y": 95, "x1": 130, "y1": 96.4, "text": "\"Citação longa de autor famoso aqui\"" }
  ],
  "graph": {
    "nodes": [{ "id": "n1", "label": "...", "shape": "rectangle", "bbox": { "x": 80, "y": 70, "width": 60, "height": 40 } }],
    "edges": []
  }
}
```

Importar no test com `as PdfTextSpan[]` / `as ImportGraph` — padrão `golden-schema.test.ts` L1-12.

---

### `.cursor/docs/lib/import/extractors-vision.md` (docs)

**Analog:** `.cursor/docs/lib/import/extractors-vision.md` (tabela de módulos)

Adicionar linha na seção PDF:
```markdown
| `pdf-fusion-segregate.ts` | `segregateContextualTexts` — spans → `annotations[]`, demote nós-contexto |
```

Documentar ordem do pipeline em `pdf-fusion.ts` (product-context.mdc exige update ao alterar contratos públicos).

---

## Shared Patterns

### Pure domain module (sem IO)

**Source:** `src/lib/import/extractors/pdf-fusion-merge.ts`
**Apply to:** `pdf-fusion-segregate.ts`, funções exportadas de merge

```typescript
/**
 * Fusão pura (sem IO): visão (topologia + formas) × spans PyMuPDF (grafia exata).
 */
import type { ImportGraph } from "../types";
import type { PdfTextSpan } from "./pdf-pymupdf-spans";

export interface FusionResult {
  graph: ImportGraph;
  correctedLabels: number;
  matchedNodes: number;
  candidates: number;
}
```

### Warnings acumulados em pt-BR

**Source:** `src/lib/import/extractors/pdf-fusion.ts` L97-113, `post-process.ts` L56-77
**Apply to:** orquestrador + segregate

```typescript
const warnings: string[] = [];
warnings.push(
  `Fusão visão×texto: ${fused.correctedLabels} rótulo(s) corrigido(s)...`
);
// segregate:
warnings.push(
  `Segregação contextual: ${annotations.length} anotação(ões) extraída(s); ${orphanCount} span(s) sem card pai.`
);
graph.warnings = [...(graph.warnings ?? []), ...warnings];
```

### Imutabilidade do grafo

**Source:** `pdf-fusion-merge.ts` L159-164, L244
**Apply to:** segregate, merge, dropSpuriousNodes

```typescript
return { graph: { ...graph, nodes, annotations }, warnings };
return { ...graph, nodes, edges };
```

### Testes Vitest co-localizados

**Source:** `src/lib/import/extractors/pdf-fusion.test.ts`
**Apply to:** `pdf-fusion-segregate.test.ts`, extensão de `pdf-fusion.test.ts`

- `describe` por função exportada
- helper `span()` para `PdfTextSpan`
- grafos inline `ImportGraph` sem mock de OpenAI
- `vi.mock` **não** necessário para segregate (domínio puro)

### Bbox containment (±2pt tolerância)

**Source:** `pdf-page-context.ts` L336-341, `pdf-node-utils.ts` L65-70
**Apply to:** segregate (associação span → card)

```typescript
cx >= bbox.x - 2 &&
cx <= bbox.x + bbox.width + 2 &&
cy >= bbox.y - 2 &&
cy <= bbox.y + bbox.height + 2
```

### Geometry-first (não reclassificar por label)

**Source:** `vision-prompts.ts` L12-18, `.cursor/rules/import-engine-context.mdc`
**Apply to:** segregate — preservar `node.shape` ao filtrar nós; não inferir action/decision por texto contextual.

---

## No Analog Found

| File | Role | Data Flow | Reason |
|------|------|-----------|--------|
| `ImportAnnotation` em `types.ts` | model | transform | Tipo ainda ausente no repo — definido na Phase 16; usar spike 005 como spec até merge |

## Metadata

**Analog search scope:** `src/lib/import/extractors/`, `src/lib/import/types.ts`, `src/lib/import/__fixtures__/`, `.planning/spikes/005-layered-bpmn-import/`, `scripts/golden-fusion.mjs`, `.planning/phases/18-normalizer-fidelidade/18-PATTERNS.md`
**Files scanned:** ~35
**Pattern extraction date:** 2026-06-25
