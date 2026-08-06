/**
 * Pós-processamento VisionGraphLlmOutput → ImportGraph.
 * Aplica method "vision", warnings EXT-05 (D-11–D-14) e multi-página (D-09).
 */
import type { ImportEdge, ImportGraph, ImportNode } from "../types";
import type { VisionGraphLlmOutput } from "./vision-schema";

export function llmOutputToImportGraph(
  llm: VisionGraphLlmOutput,
  opts?: { pageCount?: number }
): ImportGraph {
  const nodes: ImportNode[] = llm.nodes.map((n) => {
    const node: ImportNode = {
      id: n.id,
      label: n.label,
      shape: n.shape,
    };
    if (n.bbox !== null) {
      node.bbox = n.bbox;
    }
    return node;
  });

  const edges: ImportEdge[] = llm.edges.map((e) => {
    const edge: ImportEdge = {
      id: e.id,
      source: e.source,
      target: e.target,
    };
    if (e.label !== null) {
      edge.label = e.label;
    }
    if (e.style !== null) {
      edge.style = e.style;
    }
    return edge;
  });

  const annotations =
    llm.annotations?.flatMap((a) => {
      const text = a.text.trim();
      if (!text) return [];
      return [
        {
          text,
          kind: a.kind,
          ...(a.bbox ? { bbox: a.bbox } : {}),
        },
      ];
    }) ?? [];

  const graph: ImportGraph = {
    nodes,
    edges,
    method: "vision",
    warnings: [],
    ...(annotations.length > 0 ? { annotations } : {}),
  };

  appendMissingLabelWarnings(graph);

  const pageCount = opts?.pageCount ?? 1;
  if (pageCount > 1) {
    appendMultiPageWarning(graph, pageCount);
  }

  return graph;
}

/** D-11–D-13: nós sem label legível entram no grafo com aviso individual. */
export function appendMissingLabelWarnings(graph: ImportGraph): void {
  if (!graph.warnings) {
    graph.warnings = [];
  }
  for (const node of graph.nodes) {
    if (!node.label.trim()) {
      node.label = "";
      graph.warnings.push(`Nó ${node.id}: label não identificado na imagem`);
    }
  }
}

/** D-09: aviso quando PDF multi-página — apenas página 1 processada. */
export function appendMultiPageWarning(graph: ImportGraph, pageCount: number): void {
  if (pageCount <= 1) return;
  if (!graph.warnings) {
    graph.warnings = [];
  }
  graph.warnings.push(
    `PDF com ${pageCount} páginas: apenas a página 1 foi processada; páginas extras foram ignoradas.`
  );
}
