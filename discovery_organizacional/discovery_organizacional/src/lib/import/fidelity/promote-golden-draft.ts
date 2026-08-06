import type { ImportEdge, ImportGraph, ImportNode } from "../types";
import type { GoldenFixture } from "./types";
import { normalizeLabel } from "./normalize-label";

function incidentDegree(nodeId: string, edges: ImportEdge[]): number {
  let d = 0;
  for (const e of edges) {
    if (e.source === nodeId || e.target === nodeId) d++;
  }
  return d;
}

/**
 * Promove draft de extração para golden: dedup por label, ids g-*, meta curada.
 */
export function promoteDraftToGolden(
  draft: ImportGraph,
  meta: GoldenFixture["meta"]
): GoldenFixture {
  const edges = [...draft.edges];

  const ranked = [...draft.nodes].sort(
    (a, b) => incidentDegree(b.id, edges) - incidentDegree(a.id, edges)
  );

  const keptByLabel = new Map<string, ImportNode>();
  const idRemap = new Map<string, string>();

  for (const node of ranked) {
    const labelKey = normalizeLabel(node.label);
    if (labelKey === "") {
      continue;
    }
    const existing = keptByLabel.get(labelKey);
    if (!existing) {
      keptByLabel.set(labelKey, node);
      idRemap.set(node.id, node.id);
    } else {
      idRemap.set(node.id, existing.id);
    }
  }

  const uniqueNodes = [...new Set([...keptByLabel.values()].map((n) => n.id))]
    .map((id) => draft.nodes.find((n) => n.id === id)!)
    .filter(Boolean);

  const oldToNew = new Map<string, string>();
  const nodes: ImportNode[] = uniqueNodes.map((node, index) => {
    const id = `g-${index}`;
    oldToNew.set(node.id, id);
    return { ...node, id };
  });

  const resolveId = (oldId: string): string | undefined => {
    let current = oldId;
    const seen = new Set<string>();
    while (idRemap.has(current) && idRemap.get(current) !== current) {
      if (seen.has(current)) return undefined;
      seen.add(current);
      current = idRemap.get(current)!;
    }
    return oldToNew.get(current);
  };

  const edgeSeen = new Set<string>();
  const goldenEdges: ImportEdge[] = [];
  for (const edge of edges) {
    const source = resolveId(edge.source);
    const target = resolveId(edge.target);
    if (!source || !target || source === target) continue;
    const key = `${source}->${target}`;
    if (edgeSeen.has(key)) continue;
    edgeSeen.add(key);
    const next: ImportEdge = {
      id: `g-e-${goldenEdges.length}`,
      source,
      target,
    };
    if (edge.label) next.label = edge.label;
    if (edge.style) next.style = edge.style;
    goldenEdges.push(next);
  }

  const graph: ImportGraph = {
    nodes,
    edges: goldenEdges,
    method: draft.method ?? "pdf-fusion",
    warnings: [],
  };

  return {
    meta,
    ...graph,
  };
}
