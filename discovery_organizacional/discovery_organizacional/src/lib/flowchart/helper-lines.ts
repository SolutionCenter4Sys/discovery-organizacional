/**
 * Helper lines de alinhamento ao arrastar nós (INTR-01).
 * Lib pura — sem React Flow nem React.
 */
import { nodeSizeFallback } from "./node-size-fallback";

export const SNAP_DISTANCE = 4;

export interface AlignableNode {
  id: string;
  type?: string;
  position: { x: number; y: number };
  width?: number;
  height?: number;
}

export interface NodeBounds {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  top: number;
  bottom: number;
  left: number;
  right: number;
  centerX: number;
  centerY: number;
}

export interface HelperLine {
  /** Coordenada flow (y para horizontal, x para vertical). */
  position: number;
  /** Posição de origem do nó arrastado após snap. */
  snapPosition: number;
}

export interface HelperLinesState {
  horizontal?: HelperLine;
  vertical?: HelperLine;
}

export function getNodeBounds(node: AlignableNode): NodeBounds {
  const fallback = nodeSizeFallback(node.type);
  const width =
    typeof node.width === "number" && node.width > 0
      ? node.width
      : fallback.width;
  const height =
    typeof node.height === "number" && node.height > 0
      ? node.height
      : fallback.height;
  const x = node.position.x;
  const y = node.position.y;
  return {
    id: node.id,
    x,
    y,
    width,
    height,
    top: y,
    bottom: y + height,
    left: x,
    right: x + width,
    centerX: x + width / 2,
    centerY: y + height / 2,
  };
}

function isAlignable(node: AlignableNode, draggedId: string): boolean {
  if (node.id === draggedId) return false;
  if (node.type === "lane") return false;
  return true;
}

export function computeHelperLines(
  draggedNode: AlignableNode,
  otherNodes: AlignableNode[],
  threshold = SNAP_DISTANCE
): HelperLinesState {
  const dragged = getNodeBounds(draggedNode);
  const candidates = otherNodes.filter((n) => isAlignable(n, draggedNode.id));

  if (candidates.length === 0) return {};

  let bestH: { line: HelperLine; distance: number } | undefined;
  let bestV: { line: HelperLine; distance: number } | undefined;

  for (const other of candidates) {
    const ref = getNodeBounds(other);

    const hChecks: Array<{
      draggedVal: number;
      refVal: number;
      snapY: number;
    }> = [
      { draggedVal: dragged.top, refVal: ref.top, snapY: ref.top },
      {
        draggedVal: dragged.centerY,
        refVal: ref.centerY,
        snapY: ref.centerY - dragged.height / 2,
      },
      {
        draggedVal: dragged.bottom,
        refVal: ref.bottom,
        snapY: ref.bottom - dragged.height,
      },
    ];

    for (const check of hChecks) {
      const distance = Math.abs(check.draggedVal - check.refVal);
      if (distance <= threshold && (!bestH || distance < bestH.distance)) {
        bestH = {
          line: { position: check.refVal, snapPosition: check.snapY },
          distance,
        };
      }
    }

    const vChecks: Array<{
      draggedVal: number;
      refVal: number;
      snapX: number;
    }> = [
      { draggedVal: dragged.left, refVal: ref.left, snapX: ref.left },
      {
        draggedVal: dragged.centerX,
        refVal: ref.centerX,
        snapX: ref.centerX - dragged.width / 2,
      },
      {
        draggedVal: dragged.right,
        refVal: ref.right,
        snapX: ref.right - dragged.width,
      },
    ];

    for (const check of vChecks) {
      const distance = Math.abs(check.draggedVal - check.refVal);
      if (distance <= threshold && (!bestV || distance < bestV.distance)) {
        bestV = {
          line: { position: check.refVal, snapPosition: check.snapX },
          distance,
        };
      }
    }
  }

  const result: HelperLinesState = {};
  if (bestH) result.horizontal = bestH.line;
  if (bestV) result.vertical = bestV.line;
  return result;
}

export function getSnapPosition(
  _draggedNode: AlignableNode,
  lines: HelperLinesState
): { x?: number; y?: number } | undefined {
  const x = lines.vertical?.snapPosition;
  const y = lines.horizontal?.snapPosition;
  if (x === undefined && y === undefined) return undefined;
  return {
    ...(x !== undefined ? { x } : {}),
    ...(y !== undefined ? { y } : {}),
  };
}
