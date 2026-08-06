/**
 * Alias público SCHM-03 — serialização bidirecional de edges.
 * Implementação canônica em reactflow-serialization.ts (Phase 7).
 */
export {
  toRfEdges,
  toFlowEdge as toFlowEdgeDto,
  toFlowNode,
  toRfNodes,
  stripUiEphemeralFields,
  type RfEdgeLike,
  type RfNodeLike,
} from "./reactflow-serialization";

import type { ReactFlowEdge } from "@/types/flowchart";
import { toRfEdges } from "./reactflow-serialization";

/** Serializa uma única edge para runtime React Flow. */
export function toRfEdge(edge: ReactFlowEdge) {
  return toRfEdges([edge])[0]!;
}
