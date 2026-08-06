/**
 * Pilhas snapshot push/undo/redo puras — sem React ou @xyflow/react.
 */

export interface FlowSnapshotNode {
  id: string;
  position?: { x: number; y: number };
  selected?: boolean;
  [key: string]: unknown;
}

export interface FlowSnapshotEdge {
  id: string;
  source: string;
  target: string;
  selected?: boolean;
  [key: string]: unknown;
}

export interface FlowSnapshot {
  nodes: FlowSnapshotNode[];
  edges: FlowSnapshotEdge[];
}

export function pushSnapshot(
  past: FlowSnapshot[],
  snap: FlowSnapshot,
  max = 50
): FlowSnapshot[] {
  const next = [...past, snap];
  return next.length > max ? next.slice(-max) : next;
}

export function undo(
  past: FlowSnapshot[],
  future: FlowSnapshot[],
  current: FlowSnapshot
): {
  past: FlowSnapshot[];
  future: FlowSnapshot[];
  current: FlowSnapshot | null;
} {
  if (past.length === 0) return { past, future, current: null };
  const previous = past[past.length - 1];
  return {
    past: past.slice(0, -1),
    future: [current, ...future],
    current: previous,
  };
}

export function redo(
  past: FlowSnapshot[],
  future: FlowSnapshot[],
  current: FlowSnapshot
): {
  past: FlowSnapshot[];
  future: FlowSnapshot[];
  current: FlowSnapshot | null;
} {
  if (future.length === 0) return { past, future, current: null };
  const next = future[0];
  return {
    past: [...past, current],
    future: future.slice(1),
    current: next,
  };
}

export function canUndo(past: FlowSnapshot[]): boolean {
  return past.length > 0;
}

export function canRedo(future: FlowSnapshot[]): boolean {
  return future.length > 0;
}
