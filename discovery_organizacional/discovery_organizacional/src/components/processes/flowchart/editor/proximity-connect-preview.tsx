"use client";

import { getBezierPath, Position, type Node } from "@xyflow/react";
import type { ProximityTarget } from "@/lib/flowchart/proximity-connect";

interface Props {
  draggingNodeId: string | null;
  proximityTarget: ProximityTarget | null;
  nodes: Node[];
}

function nodeCenter(node: Node): { x: number; y: number } {
  const w =
    typeof node.width === "number"
      ? node.width
      : (node.measured?.width ?? 150);
  const h =
    typeof node.height === "number"
      ? node.height
      : (node.measured?.height ?? 60);
  return {
    x: node.position.x + w / 2,
    y: node.position.y + h / 2,
  };
}

export function ProximityConnectPreview({
  draggingNodeId,
  proximityTarget,
  nodes,
}: Props) {
  if (!draggingNodeId || !proximityTarget) return null;

  const sourceNode = nodes.find((n) => n.id === draggingNodeId);
  const targetNode = nodes.find((n) => n.id === proximityTarget.nodeId);
  if (!sourceNode || !targetNode) return null;

  const source = nodeCenter(sourceNode);
  const target = nodeCenter(targetNode);

  const [path] = getBezierPath({
    sourceX: source.x,
    sourceY: source.y,
    targetX: target.x,
    targetY: target.y,
    sourcePosition: Position.Right,
    targetPosition: Position.Left,
  });

  return (
    <>
      <svg className="pointer-events-none absolute inset-0 overflow-visible">
        <path
          d={path}
          fill="none"
          stroke="rgb(var(--c-accent))"
          strokeWidth={2}
          strokeDasharray="6 4"
          opacity={0.45}
        />
      </svg>
      <div
        className="pointer-events-none absolute rounded-md ring-2 ring-foursys-accent/60"
        style={{
          left: targetNode.position.x - 4,
          top: targetNode.position.y - 4,
          width: (targetNode.width ?? 150) + 8,
          height: (targetNode.height ?? 60) + 8,
        }}
      />
    </>
  );
}
