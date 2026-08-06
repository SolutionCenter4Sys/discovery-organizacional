# Import — Normalizer

**Última revisão:** 2026-06-23  
**Fontes:** `src/lib/import/normalize/*`, `adapters/miro-to-graph.ts`

---

## classify-node-type.ts

**Geometry-first** — shape determina tipo, label **não** decide action vs decision.

| Shape | Tipo |
|-------|------|
| rectangle, sticky | `action` |
| rhombus | `decision` |
| ellipse | `start` (in-degree 0) / `end` (out-degree 0) |

Anti-falso-positivo: retângulo `"Aprovado?"` permanece `action`.

---

## graph-to-reactflow.ts

### graphToReactFlow(graph, options?)

| Campo | Detalhe |
|-------|---------|
| Objetivo | `ImportGraph` → `ReactFlowJson` **v2** |
| Opções | `aiRunId`, `aiModel`, `applyAutoLayout`, `frameOrigin` |
| Edges | `type: smoothstep`, `markerEnd: "arrowclosed"` em toda aresta importada |
| Handles | `sourceHandle`/`targetHandle` omitidos no import visual — preenchidos após edição/reconnect |
| Edges dashed | `kind: exception`, `animated: true` |
| Layout | `apply-import-layout.ts` + dagre se bbox ausente |

---

## branch-label.ts

Labels em arestas de decisão (Sim/Não).

---

## Adapters

### miroItemsToImportGraph(items, frameOrigin?)

Cheerio HTML Miro → `ImportGraph`. Usado por `normalizeMiroFrame` facade.

**Invariante GRPH-04:** Mermaid sempre via `reactFlowToMermaid(json)` após conversão — nunca `mermaidToReactFlow` no import visual (exceto mermaid-text legado).

Fixture referência: `__fixtures__/sample-import-graph.json`.
