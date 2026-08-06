import type { ReactFlowEdge, ReactFlowNode } from "@/types";

const DEFAULT_WIDTH = 150;
const DEFAULT_HEIGHT = 60;

interface NodeLike {
  id: string;
  position: { x: number; y: number };
  width?: number;
  height?: number;
}

function nodeCenter(node: NodeLike): { x: number; y: number } {
  const w = node.width ?? DEFAULT_WIDTH;
  const h = node.height ?? DEFAULT_HEIGHT;
  return {
    x: node.position.x + w / 2,
    y: node.position.y + h / 2,
  };
}

/** Infere handles source/target para fluxo LR com base na posição relativa dos nós. */
export function inferEdgeHandles(
  source: NodeLike,
  target: NodeLike
): { sourceHandle: string; targetHandle: string } {
  const src = nodeCenter(source);
  const tgt = nodeCenter(target);
  const dx = tgt.x - src.x;
  const dy = tgt.y - src.y;

  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0
      ? { sourceHandle: "right-s", targetHandle: "left-t" }
      : { sourceHandle: "left-s", targetHandle: "right-t" };
  }

  return dy >= 0
    ? { sourceHandle: "bottom-s", targetHandle: "top-t" }
    : { sourceHandle: "top-s", targetHandle: "bottom-t" };
}

function edgeNeedsHandleInference(edge: ReactFlowEdge): boolean {
  return !edge.sourceHandle || !edge.targetHandle;
}

/** Preenche handles ausentes em arestas (ex.: import sem sourceHandle/targetHandle). */
export function hydrateEdgesWithDefaultHandles(
  nodes: ReactFlowNode[],
  edges: ReactFlowEdge[]
): ReactFlowEdge[] {
  const nodeById = new Map(nodes.map((n) => [n.id, n]));

  return edges.map((edge) => {
    if (!edgeNeedsHandleInference(edge)) return edge;

    const source = nodeById.get(edge.source);
    const target = nodeById.get(edge.target);
    if (!source || !target) return edge;

    const inferred = inferEdgeHandles(source, target);
    return {
      ...edge,
      sourceHandle: edge.sourceHandle ?? inferred.sourceHandle,
      targetHandle: edge.targetHandle ?? inferred.targetHandle,
    };
  });
}
