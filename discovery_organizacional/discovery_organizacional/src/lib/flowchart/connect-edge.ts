import type { FlowEdgeData, ReactFlowEdge } from "@/types/flowchart";
import { normalizeConnectionHandle } from "./normalize-connection-handle";
import { defaultMarkerEnd, toEdgeMarkerJson } from "./marker-utils";

export interface ConnectionLike {
  source: string;
  target: string;
  sourceHandle?: string | null;
  targetHandle?: string | null;
}

/** Anexa edge humana sem checar duplicata source+target (CONN-03 multi-edge). */
export function appendHumanEdge(
  edges: ReactFlowEdge[],
  connection: ConnectionLike
): ReactFlowEdge[] {
  const id = `e-${connection.source}-${connection.target}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  const sourceHandle = normalizeConnectionHandle(connection.sourceHandle, "source");
  const targetHandle = normalizeConnectionHandle(connection.targetHandle, "target");
  const newEdge = {
    id,
    source: connection.source,
    target: connection.target,
    type: "smoothstep" as const,
    markerEnd: toEdgeMarkerJson(defaultMarkerEnd()),
    style: { stroke: "var(--flow-edge-default)" },
    data: {
      source: "human",
      kind: "default",
    } satisfies FlowEdgeData,
    ...(sourceHandle != null && sourceHandle !== "" ? { sourceHandle } : {}),
    ...(targetHandle != null && targetHandle !== "" ? { targetHandle } : {}),
  } satisfies ReactFlowEdge & { style: { stroke: string } };

  return [...edges, newEdge];
}
