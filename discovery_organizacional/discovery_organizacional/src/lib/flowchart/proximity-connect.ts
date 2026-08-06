export const PROXIMITY_THRESHOLD_PX = 40;

export interface ProximityTarget {
  nodeId: string;
  distance: number;
  side: "top" | "bottom" | "left" | "right";
}

interface NodeLike {
  id: string;
  type?: string;
  position: { x: number; y: number };
  width?: number;
  height?: number;
}

const DEFAULT_WIDTH = 150;
const DEFAULT_HEIGHT = 60;

function nodeRect(node: NodeLike) {
  const w = node.width ?? DEFAULT_WIDTH;
  const h = node.height ?? DEFAULT_HEIGHT;
  return {
    left: node.position.x,
    top: node.position.y,
    right: node.position.x + w,
    bottom: node.position.y + h,
  };
}

function distanceToRect(
  point: { x: number; y: number },
  rect: ReturnType<typeof nodeRect>
): number {
  const dx = Math.max(rect.left - point.x, 0, point.x - rect.right);
  const dy = Math.max(rect.top - point.y, 0, point.y - rect.bottom);
  return Math.hypot(dx, dy);
}

function closestSide(
  point: { x: number; y: number },
  rect: ReturnType<typeof nodeRect>
): ProximityTarget["side"] {
  const deltas = {
    left: Math.abs(point.x - rect.left),
    right: Math.abs(point.x - rect.right),
    top: Math.abs(point.y - rect.top),
    bottom: Math.abs(point.y - rect.bottom),
  };
  let side: ProximityTarget["side"] = "left";
  let min = deltas.left;
  for (const [key, value] of Object.entries(deltas) as Array<
    [ProximityTarget["side"], number]
  >) {
    if (value < min) {
      min = value;
      side = key;
    }
  }
  return side;
}

export function findClosestNode(
  nodes: NodeLike[],
  draggedNodeId: string,
  pointer: { x: number; y: number },
  thresholdPx = PROXIMITY_THRESHOLD_PX
): ProximityTarget | null {
  let best: ProximityTarget | null = null;

  for (const node of nodes) {
    if (node.id === draggedNodeId) continue;
    if (node.type === "lane") continue;

    const rect = nodeRect(node);
    const distance = distanceToRect(pointer, rect);
    if (distance > thresholdPx) continue;

    if (!best || distance < best.distance) {
      best = {
        nodeId: node.id,
        distance,
        side: closestSide(pointer, rect),
      };
    }
  }

  return best;
}

export function handlesForProximitySide(side: ProximityTarget["side"]): {
  sourceHandle: string;
  targetHandle: string;
} {
  switch (side) {
    case "left":
      return { sourceHandle: "right-s", targetHandle: "left-t" };
    case "right":
      return { sourceHandle: "left-s", targetHandle: "right-t" };
    case "top":
      return { sourceHandle: "bottom-s", targetHandle: "top-t" };
    case "bottom":
      return { sourceHandle: "top-s", targetHandle: "bottom-t" };
    default: {
      const _exhaustive: never = side;
      void _exhaustive;
      return { sourceHandle: "right-s", targetHandle: "left-t" };
    }
  }
}
