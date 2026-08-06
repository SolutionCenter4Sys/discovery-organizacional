/**
 * SCHM-03 — round-trip de campos edge v2 (markerEnd, handles).
 * Distinto de round-trip.test.ts (Mermaid ↔ React Flow).
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("@xyflow/react", () => ({
  MarkerType: {
    Arrow: "arrow",
    ArrowClosed: "arrowclosed",
  },
}));

vi.mock("@/lib/flowchart/layout-dagre", () => ({
  applyDagreLayout: vi.fn(
    <T extends { position: { x: number; y: number } }>(nodes: T[]) =>
      nodes.map((n, i) => ({
        ...n,
        position: { x: i * 200, y: 0 },
      }))
  ),
}));

import type { ReactFlowEdge, ReactFlowJson } from "@/types/flowchart";
import { toRfEdge, toFlowEdgeDto } from "@/lib/flowchart/reactflow-edge-serialization";
import { graphToReactFlow } from "@/lib/import/normalize/graph-to-reactflow";
import type { ImportGraph } from "@/lib/import/types";

const fixtureJson: ReactFlowJson = {
  version: 2,
  nodes: [
    {
      id: "n1",
      type: "action",
      position: { x: 0, y: 0 },
      data: { label: "A", source: "human" },
    },
    {
      id: "n2",
      type: "action",
      position: { x: 200, y: 0 },
      data: { label: "B", source: "human" },
    },
  ],
  edges: [
    {
      id: "e1",
      source: "n1",
      target: "n2",
      type: "smoothstep",
      markerEnd: "arrowclosed",
      sourceHandle: "right",
      targetHandle: "left",
      data: { source: "human", kind: "default" },
    } satisfies ReactFlowEdge,
  ],
};

describe("import-round-trip SCHM-03", () => {
  it("toRfEdge → toFlowEdgeDto preserva markerEnd e handles", () => {
    const edge = fixtureJson.edges[0]!;
    const rf = toRfEdge(edge);
    const back = toFlowEdgeDto(rf);

    expect(back.markerEnd).toEqual(
      expect.objectContaining({ type: "arrowclosed" })
    );
    expect(back.sourceHandle).toBe("right-s");
    expect(back.targetHandle).toBe("left-t");
    expect(back.id).toBe(edge.id);
  });

  it("graphToReactFlow emite version 2 e markerEnd em toda edge", () => {
    const graph: ImportGraph = {
      nodes: [
        { id: "a", label: "A", shape: "rectangle" },
        { id: "b", label: "B", shape: "rectangle" },
      ],
      edges: [{ id: "e-ab", source: "a", target: "b" }],
    };
    const { json } = graphToReactFlow(graph);
    expect(json.version).toBe(2);
    expect(json.edges.length).toBeGreaterThan(0);
    for (const e of json.edges) {
      expect(e.markerEnd).toBe("arrowclosed");
    }
  });
});
