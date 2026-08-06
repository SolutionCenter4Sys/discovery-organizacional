import type { ImportEdge, ImportGraph, ImportNode } from "../types";
import { normalizeLabel } from "./normalize-label";

export function computeDegrees(
  nodeIds: Set<string>,
  edges: ImportEdge[]
): { inDegree: Map<string, number>; outDegree: Map<string, number> } {
  const inDegree = new Map<string, number>();
  const outDegree = new Map<string, number>();
  for (const id of nodeIds) {
    inDegree.set(id, 0);
    outDegree.set(id, 0);
  }
  for (const edge of edges) {
    if (!nodeIds.has(edge.source) || !nodeIds.has(edge.target)) continue;
    outDegree.set(edge.source, (outDegree.get(edge.source) ?? 0) + 1);
    inDegree.set(edge.target, (inDegree.get(edge.target) ?? 0) + 1);
  }
  return { inDegree, outDegree };
}

/**
 * Resolve IDs de nós ellipse classificados como start/end pela topologia do grafo.
 * Espelha a heurística de resolveEllipseTypes em classify-node-type.ts (D-02).
 */
export function resolveTerminalNodeIds(
  nodes: ImportNode[],
  edges: ImportEdge[]
): { startIds: Set<string>; endIds: Set<string> } {
  const startIds = new Set<string>();
  const endIds = new Set<string>();
  const ellipseNodes = nodes.filter((n) => n.shape === "ellipse");
  if (ellipseNodes.length === 0) {
    return { startIds, endIds };
  }

  const nodeIds = new Set(nodes.map((n) => n.id));
  const { inDegree, outDegree } = computeDegrees(nodeIds, edges);

  const getIn = (id: string) => inDegree.get(id) ?? 0;
  const getOut = (id: string) => outDegree.get(id) ?? 0;

  if (ellipseNodes.length === 1) {
    const n = ellipseNodes[0];
    if (getOut(n.id) === 0 && getIn(n.id) >= 1) {
      endIds.add(n.id);
    } else {
      startIds.add(n.id);
    }
    return { startIds, endIds };
  }

  const startCandidates = ellipseNodes.filter(
    (n) => getIn(n.id) === 0 && getOut(n.id) >= 1
  );
  const endCandidates = ellipseNodes.filter(
    (n) => getOut(n.id) === 0 && getIn(n.id) >= 1
  );

  for (const n of endCandidates) {
    endIds.add(n.id);
  }

  if (startCandidates.length >= 2) {
    const sorted = [...startCandidates].sort(
      (a, b) => (a.bbox?.x ?? 0) - (b.bbox?.x ?? 0)
    );
    startIds.add(sorted[0].id);
  } else if (startCandidates.length === 1) {
    startIds.add(startCandidates[0].id);
  }

  for (const n of ellipseNodes) {
    if (startIds.has(n.id) || endIds.has(n.id)) continue;
    if (getOut(n.id) === 0 && getIn(n.id) >= 1) {
      endIds.add(n.id);
    } else {
      startIds.add(n.id);
    }
  }

  return { startIds, endIds };
}

/** DFS tricolor — retorna nós que participam de algum ciclo direcionado. */
export function findNodesInCycles(
  nodeIds: Set<string>,
  edges: ImportEdge[]
): Set<string> {
  const adj = new Map<string, string[]>();
  for (const id of nodeIds) {
    adj.set(id, []);
  }
  for (const edge of edges) {
    if (!nodeIds.has(edge.source) || !nodeIds.has(edge.target)) continue;
    adj.get(edge.source)!.push(edge.target);
  }

  const WHITE = 0;
  const GRAY = 1;
  const BLACK = 2;
  const color = new Map<string, number>();
  for (const id of nodeIds) {
    color.set(id, WHITE);
  }

  const inCycle = new Set<string>();

  function dfs(nodeId: string): void {
    color.set(nodeId, GRAY);
    for (const next of adj.get(nodeId) ?? []) {
      const nextColor = color.get(next);
      if (nextColor === GRAY) {
        inCycle.add(nodeId);
        inCycle.add(next);
      } else if (nextColor === WHITE) {
        dfs(next);
        if (inCycle.has(next)) {
          inCycle.add(nodeId);
        }
      }
    }
    color.set(nodeId, BLACK);
  }

  for (const id of nodeIds) {
    if (color.get(id) === WHITE) {
      dfs(id);
    }
  }

  return inCycle;
}

export function toDirectedEdgeKeys(
  graph: ImportGraph,
  labelOf: (nodeId: string) => string
): Set<string> {
  const keys = new Set<string>();
  const nodeIds = new Set(graph.nodes.map((n) => n.id));
  for (const edge of graph.edges) {
    if (!nodeIds.has(edge.source) || !nodeIds.has(edge.target)) continue;
    const src = normalizeLabel(labelOf(edge.source));
    const tgt = normalizeLabel(labelOf(edge.target));
    keys.add(`${src}→${tgt}`);
  }
  return keys;
}
