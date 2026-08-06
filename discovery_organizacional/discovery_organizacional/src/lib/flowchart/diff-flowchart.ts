import type { ReactFlowEdge, ReactFlowJson, ReactFlowNode } from "@/types/flowchart";

export type DiffChangeKind = "added" | "removed" | "modified" | "layout-only";

export interface DiffNode {
  id: string;
  label: string;
  kind: DiffChangeKind;
}

export interface DiffEdge {
  key: string;
  source: string;
  target: string;
  label: string;
  kind: DiffChangeKind;
}

export interface FlowchartDiffSummary {
  added: number;
  removed: number;
  modified: number;
  layoutOnly: number;
}

export interface FlowchartDiff {
  nodes: DiffNode[];
  edges: DiffEdge[];
  summary: FlowchartDiffSummary;
}

export interface DiffFlowchartsOptions {
  /** Quando true, mudanças só de posição entram como layout-only. */
  includeLayoutChanges?: boolean;
}

function nodeSemanticKey(node: ReactFlowNode): string {
  return `${node.type}|${node.data.label}`;
}

function normalizeEdgeLabel(label?: string): string {
  return (label ?? "").trim();
}

function edgeSemanticKey(edge: ReactFlowEdge): string {
  return `${edge.source}|${edge.target}|${normalizeEdgeLabel(edge.label)}`;
}

function emptyJson(): ReactFlowJson {
  return { version: 1, nodes: [], edges: [] };
}

function diffNodes(
  a: ReactFlowJson,
  b: ReactFlowJson,
  includeLayoutChanges: boolean
): { nodes: DiffNode[]; summary: FlowchartDiffSummary } {
  const mapA = new Map(a.nodes.map((n) => [n.id, n]));
  const mapB = new Map(b.nodes.map((n) => [n.id, n]));
  const nodes: DiffNode[] = [];
  const summary: FlowchartDiffSummary = {
    added: 0,
    removed: 0,
    modified: 0,
    layoutOnly: 0,
  };

  for (const [id, nodeA] of mapA) {
    const nodeB = mapB.get(id);
    if (!nodeB) {
      nodes.push({ id, label: nodeA.data.label, kind: "removed" });
      summary.removed += 1;
      continue;
    }

    const semA = nodeSemanticKey(nodeA);
    const semB = nodeSemanticKey(nodeB);
    if (semA !== semB) {
      nodes.push({ id, label: nodeB.data.label, kind: "modified" });
      summary.modified += 1;
      continue;
    }

    const moved =
      nodeA.position.x !== nodeB.position.x ||
      nodeA.position.y !== nodeB.position.y;
    if (moved && includeLayoutChanges) {
      nodes.push({ id, label: nodeB.data.label, kind: "layout-only" });
      summary.layoutOnly += 1;
    }
  }

  for (const [id, nodeB] of mapB) {
    if (!mapA.has(id)) {
      nodes.push({ id, label: nodeB.data.label, kind: "added" });
      summary.added += 1;
    }
  }

  return { nodes, summary };
}

function edgeDataKey(edge: ReactFlowEdge): string {
  const label = normalizeEdgeLabel(edge.label);
  const kind = edge.data?.kind ?? "default";
  return `${label}|${kind}`;
}

function diffEdges(
  a: ReactFlowJson,
  b: ReactFlowJson
): { edges: DiffEdge[]; summary: FlowchartDiffSummary } {
  const keysA = new Map<string, ReactFlowEdge>();
  for (const edge of a.edges) {
    keysA.set(edgeSemanticKey(edge), edge);
  }

  const keysB = new Map<string, ReactFlowEdge>();
  for (const edge of b.edges) {
    keysB.set(edgeSemanticKey(edge), edge);
  }

  const edges: DiffEdge[] = [];
  const summary: FlowchartDiffSummary = {
    added: 0,
    removed: 0,
    modified: 0,
    layoutOnly: 0,
  };

  for (const [key, edgeA] of keysA) {
    const edgeB = keysB.get(key);
    const label = normalizeEdgeLabel(edgeA.label);
    if (!edgeB) {
      edges.push({
        key,
        source: edgeA.source,
        target: edgeA.target,
        label,
        kind: "removed",
      });
      summary.removed += 1;
      continue;
    }

    if (edgeDataKey(edgeA) !== edgeDataKey(edgeB)) {
      edges.push({
        key,
        source: edgeB.source,
        target: edgeB.target,
        label: normalizeEdgeLabel(edgeB.label),
        kind: "modified",
      });
      summary.modified += 1;
    }
  }

  for (const [key, edgeB] of keysB) {
    if (!keysA.has(key)) {
      edges.push({
        key,
        source: edgeB.source,
        target: edgeB.target,
        label: normalizeEdgeLabel(edgeB.label),
        kind: "added",
      });
      summary.added += 1;
    }
  }

  return { edges, summary };
}

function mergeSummaries(
  a: FlowchartDiffSummary,
  b: FlowchartDiffSummary
): FlowchartDiffSummary {
  return {
    added: a.added + b.added,
    removed: a.removed + b.removed,
    modified: a.modified + b.modified,
    layoutOnly: a.layoutOnly + b.layoutOnly,
  };
}

/**
 * Compara dois fluxogramas semanticamente (nós por id + type/label; edges por source/target/label).
 * Mudanças só de posição são ignoradas por padrão (D-14).
 */
export function diffFlowcharts(
  a: ReactFlowJson | null | undefined,
  b: ReactFlowJson | null | undefined,
  options?: DiffFlowchartsOptions
): FlowchartDiff {
  const jsonA = a ?? emptyJson();
  const jsonB = b ?? emptyJson();
  const includeLayoutChanges = options?.includeLayoutChanges ?? false;

  const nodeResult = diffNodes(jsonA, jsonB, includeLayoutChanges);
  const edgeResult = diffEdges(jsonA, jsonB);

  return {
    nodes: nodeResult.nodes,
    edges: edgeResult.edges,
    summary: mergeSummaries(nodeResult.summary, edgeResult.summary),
  };
}
