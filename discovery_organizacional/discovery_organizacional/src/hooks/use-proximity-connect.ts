"use client";

import { useCallback, useState } from "react";
import type {
  Connection,
  Edge,
  Node,
  OnNodeDrag,
  OnConnectEnd,
} from "@xyflow/react";
import {
  findClosestNode,
  handlesForProximitySide,
  PROXIMITY_THRESHOLD_PX,
  type ProximityTarget,
} from "@/lib/flowchart/proximity-connect";

export { PROXIMITY_THRESHOLD_PX, type ProximityTarget };
export { findClosestNode } from "@/lib/flowchart/proximity-connect";

interface UseProximityConnectOptions {
  nodes: Node[];
  edges: Edge[];
  onConnect: (connection: Connection) => void;
  thresholdPx?: number;
  enabled?: boolean;
  screenToFlowPosition: (pos: { x: number; y: number }) => { x: number; y: number };
}

export function useProximityConnect({
  nodes,
  edges: _edges,
  onConnect,
  thresholdPx = PROXIMITY_THRESHOLD_PX,
  enabled = true,
  screenToFlowPosition,
}: UseProximityConnectOptions) {
  const [proximityTarget, setProximityTarget] = useState<ProximityTarget | null>(
    null
  );
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);

  const clearProximity = useCallback(() => {
    setProximityTarget(null);
    setDraggingNodeId(null);
  }, []);

  const tryConnect = useCallback(
    (sourceId: string, target: ProximityTarget) => {
      const { sourceHandle, targetHandle } = handlesForProximitySide(target.side);
      onConnect({
        source: sourceId,
        target: target.nodeId,
        sourceHandle,
        targetHandle,
      });
    },
    [onConnect]
  );

  const onNodeDrag: OnNodeDrag = useCallback(
    (event, node, _nodes) => {
      if (!enabled) return;
      setDraggingNodeId(node.id);
      const pointer = screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });
      setProximityTarget(
        findClosestNode(nodes, node.id, pointer, thresholdPx)
      );
    },
    [enabled, nodes, screenToFlowPosition, thresholdPx]
  );

  const onNodeDragStop: OnNodeDrag = useCallback(
    (event, node, _nodes) => {
      if (!enabled) {
        clearProximity();
        return;
      }
      const pointer = screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });
      const target =
        proximityTarget ??
        findClosestNode(nodes, node.id, pointer, thresholdPx);
      if (target) {
        tryConnect(node.id, target);
      }
      clearProximity();
    },
    [
      enabled,
      nodes,
      proximityTarget,
      screenToFlowPosition,
      thresholdPx,
      tryConnect,
      clearProximity,
    ]
  );

  const onConnectEnd: OnConnectEnd = useCallback(
    (event, connectionState) => {
      if (!enabled || connectionState.isValid) return;
      const pointer = screenToFlowPosition({
        x: "clientX" in event ? event.clientX : 0,
        y: "clientY" in event ? event.clientY : 0,
      });
      const fromId = connectionState.fromNode?.id;
      if (!fromId) return;
      const target = findClosestNode(nodes, fromId, pointer, thresholdPx);
      if (target) {
        tryConnect(fromId, target);
      }
    },
    [enabled, nodes, screenToFlowPosition, thresholdPx, tryConnect]
  );

  return {
    proximityTarget,
    draggingNodeId,
    onNodeDrag,
    onNodeDragStop,
    onConnectEnd,
    clearProximity,
  };
}
