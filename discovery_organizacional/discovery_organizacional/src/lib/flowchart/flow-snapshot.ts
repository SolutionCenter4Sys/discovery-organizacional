/**
 * Captura e restauração de snapshots undo/redo via DTO canônico (toFlowNode/toFlowEdge).
 */
import type { Edge, Node } from "@xyflow/react";
import type { ReactFlowEdge, ReactFlowNode } from "@/types/flowchart";
import {
  toFlowEdge,
  toFlowNode,
  toRfEdges,
  toRfNodes,
} from "./reactflow-serialization";
import type { FlowSnapshot } from "./flow-history";

export function captureFlowSnapshot(nodes: Node[], edges: Edge[]): FlowSnapshot {
  return {
    nodes: nodes.map(toFlowNode) as unknown as FlowSnapshot["nodes"],
    edges: edges.map(toFlowEdge) as unknown as FlowSnapshot["edges"],
  };
}

export function restoreFlowSnapshot(
  snap: FlowSnapshot,
  commentsCountByNode?: Record<string, number>
): { nodes: Node[]; edges: Edge[] } {
  const flowNodes = snap.nodes as unknown as ReactFlowNode[];
  const flowEdges = snap.edges as unknown as ReactFlowEdge[];
  return {
    nodes: toRfNodes(flowNodes, commentsCountByNode) as Node[],
    edges: toRfEdges(flowEdges, flowNodes) as Edge[],
  };
}
