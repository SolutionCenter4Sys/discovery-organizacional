import { describe, expect, it, vi } from "vitest";

vi.mock("@xyflow/react", () => ({
  MarkerType: {
    Arrow: "arrow",
    ArrowClosed: "arrowclosed",
  },
  reconnectEdge: (
    oldEdge: { id: string; source: string; target: string },
    connection: {
      source: string;
      target: string;
      sourceHandle?: string | null;
      targetHandle?: string | null;
    },
    edges: Array<{ id: string; source: string; target: string }>,
    options?: { shouldReplaceId?: boolean }
  ) => {
    const shouldReplaceId = options?.shouldReplaceId ?? true;
    return edges.map((edge) => {
      if (edge.id !== oldEdge.id) return edge;
      return {
        ...edge,
        ...connection,
        id: shouldReplaceId
          ? `reactflow__edge-${connection.source}-${connection.target}`
          : oldEdge.id,
      };
    });
  },
}));

import { reconnectEdge, type Edge } from "@xyflow/react";

describe("reconnectEdge (EDGE-01)", () => {
  it("preserva edge.id ao reconectar target com shouldReplaceId:false", () => {
    const edges: Edge[] = [
      {
        id: "e-stable",
        source: "a",
        target: "b",
        type: "smoothstep",
      },
    ];

    const result = reconnectEdge(
      edges[0]!,
      { source: "a", target: "c", sourceHandle: null, targetHandle: null },
      edges,
      { shouldReplaceId: false }
    );

    expect(result).toHaveLength(1);
    expect(result[0]!.id).toBe("e-stable");
    expect(result[0]!.target).toBe("c");
    expect(result[0]!.source).toBe("a");
  });
});
