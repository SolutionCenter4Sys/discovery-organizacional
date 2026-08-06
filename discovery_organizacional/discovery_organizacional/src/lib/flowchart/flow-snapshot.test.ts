import { describe, expect, it, vi } from "vitest";
import type { Edge, Node } from "@xyflow/react";

vi.mock("@xyflow/react", () => ({
  MarkerType: {
    Arrow: "arrow",
    ArrowClosed: "arrowclosed",
  },
}));

import {
  canUndo,
  pushSnapshot,
  undo,
  type FlowSnapshot,
} from "./flow-history";
import { captureFlowSnapshot, restoreFlowSnapshot } from "./flow-snapshot";

function makeCanvasNode(id: string): Node {
  return {
    id,
    type: "action",
    position: { x: 10, y: 20 },
    data: {
      label: `Node ${id}`,
      source: "human",
      __commentsCount: 2,
    },
  } as Node;
}

function makeCanvasEdge(): Edge {
  return {
    id: "e-1",
    source: "n-a",
    target: "n-b",
    type: "smoothstep",
    sourceHandle: "right-s",
    targetHandle: "left-t",
    data: {
      source: "human",
      kind: "default",
      __toolbarOpen: true,
      __setToolbarOffset: () => undefined,
    },
    markerEnd: {
      type: "arrowclosed",
      width: 20,
      height: 20,
      color: "#fff",
    },
  } as Edge;
}

describe("flow-snapshot", () => {
  it("captureFlowSnapshot remove campos efêmeros __* do data", () => {
    const snap = captureFlowSnapshot(
      [makeCanvasNode("n-a"), makeCanvasNode("n-b")],
      [makeCanvasEdge()]
    );
    expect(snap.nodes).toHaveLength(2);
    expect(snap.edges).toHaveLength(1);
    expect(snap.edges[0].data).not.toHaveProperty("__toolbarOpen");
    expect(snap.edges[0].data).not.toHaveProperty("__setToolbarOffset");
    expect(snap.nodes[0].data).not.toHaveProperty("__commentsCount");
  });

  it("restoreFlowSnapshot roundtrip preserva tipo e handles", () => {
    const before = captureFlowSnapshot(
      [makeCanvasNode("n-a"), makeCanvasNode("n-b")],
      [makeCanvasEdge()]
    );
    const restored = restoreFlowSnapshot(before, { "n-a": 5 });
    expect(restored.nodes).toHaveLength(2);
    expect(restored.edges).toHaveLength(1);
    expect(restored.nodes[0].type).toBe("action");
    expect(restored.edges[0].sourceHandle).toBe("right-s");
    expect(restored.edges[0].targetHandle).toBe("left-t");
    expect(
      (restored.nodes[0].data as Record<string, unknown>).__commentsCount
    ).toBe(5);
  });

  it("undo após adicionar nó restaura grafo anterior sem crash", () => {
    const initialNodes = [makeCanvasNode("n-a")];
    const initialEdges: Edge[] = [];
    const initialSnap = captureFlowSnapshot(initialNodes, initialEdges);

    const afterAdd = captureFlowSnapshot(
      [...initialNodes, makeCanvasNode("n-new")],
      initialEdges
    );

    const past: FlowSnapshot[] = pushSnapshot([], initialSnap);
    const undoResult = undo(past, [], afterAdd);
    expect(canUndo(past)).toBe(true);
    expect(undoResult.current).toEqual(initialSnap);

    const restored = restoreFlowSnapshot(undoResult.current!);
    expect(restored.nodes).toHaveLength(1);
    expect(restored.nodes[0].id).toBe("n-a");
    expect(restored.nodes[0].type).toBe("action");
  });
});
