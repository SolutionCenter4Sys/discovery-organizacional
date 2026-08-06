import type {
  ReactFlowJson,
  ReactFlowNode,
  SourceAttribution,
} from "@/types/flowchart";

export function promoteSource(source: SourceAttribution): SourceAttribution {
  return source === "ai-generated" ? "ai-reviewed" : source;
}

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

export function markNodeReviewed(
  json: ReactFlowJson,
  nodeId: string
): ReactFlowJson {
  return {
    ...json,
    nodes: json.nodes.map((n) =>
      n.id === nodeId
        ? { ...n, data: { ...n.data, source: promoteSource(n.data.source) } }
        : n
    ),
  };
}

export function markEdgeReviewed(
  json: ReactFlowJson,
  edgeId: string
): ReactFlowJson {
  return {
    ...json,
    edges: json.edges.map((e) =>
      e.id === edgeId
        ? { ...e, data: { ...e.data, source: promoteSource(e.data.source) } }
        : e
    ),
  };
}

export interface PendingAiItem {
  id: string;
  kind: "node" | "edge";
  label: string;
  nodeType?: ReactFlowNode["type"];
}

export function listPendingAiGenerated(json: ReactFlowJson): PendingAiItem[] {
  const items: PendingAiItem[] = [];
  for (const n of json.nodes) {
    if (n.data.source === "ai-generated") {
      const label = n.data.label.trim();
      items.push({
        id: n.id,
        kind: "node",
        label: label.length > 40 ? `${label.slice(0, 37)}…` : label,
        nodeType: n.type,
      });
    }
  }
  for (const e of json.edges) {
    if (e.data.source === "ai-generated") {
      const raw = (e.label ?? e.data.label ?? "").trim() || `${e.source}→${e.target}`;
      items.push({
        id: e.id,
        kind: "edge",
        label: raw.length > 40 ? `${raw.slice(0, 37)}…` : raw,
      });
    }
  }
  return items.sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));
}

export function countAiGenerated(json: ReactFlowJson | null): number {
  if (!json) return 0;
  let n = 0;
  for (const node of json.nodes) {
    if (node.data.source === "ai-generated") n += 1;
  }
  for (const edge of json.edges) {
    if (edge.data.source === "ai-generated") n += 1;
  }
  return n;
}
