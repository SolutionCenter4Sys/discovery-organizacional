import { describe, expect, it, vi } from "vitest";
import type { ReactFlowEdge } from "@/types";

vi.mock("@xyflow/react", () => ({
  MarkerType: {
    Arrow: "arrow",
    ArrowClosed: "arrowclosed",
  },
}));

import {
  stripUiEphemeralFields,
  toFlowEdge,
  toFlowNode,
  toRfEdges,
  toRfNodes,
} from "./reactflow-serialization";
import { migrateReactFlowJson } from "./migrate-reactflow-json";

describe("reactflow-serialization", () => {
  it("round-trips sourceHandle and targetHandle", () => {
    const stored: ReactFlowEdge = {
      id: "e-1",
      source: "n-a",
      target: "n-b",
      sourceHandle: "right-s",
      targetHandle: "left-t",
      type: "smoothstep",
      data: { source: "human", kind: "default" },
    };

    const rf = toRfEdges([stored])[0]!;
    expect(rf.sourceHandle).toBe("right-s");
    expect(rf.targetHandle).toBe("left-t");

    const back = toFlowEdge(rf);
    expect(back.sourceHandle).toBe("right-s");
    expect(back.targetHandle).toBe("left-t");
  });

  it("infere handles LR quando nodes são passados e aresta não tem handles", () => {
    const rf = toRfEdges(
      [
        {
          id: "e-1",
          source: "n-a",
          target: "n-b",
          type: "smoothstep",
          data: { source: "human", kind: "default" },
        },
      ],
      [
        {
          id: "n-a",
          type: "action",
          position: { x: 0, y: 0 },
          width: 150,
          height: 60,
          data: { label: "A", source: "human" },
        },
        {
          id: "n-b",
          type: "action",
          position: { x: 300, y: 0 },
          width: 150,
          height: 60,
          data: { label: "B", source: "human" },
        },
      ]
    )[0]!;
    expect(rf.sourceHandle).toBe("right-s");
    expect(rf.targetHandle).toBe("left-t");
  });

  it("normaliza handles legados right/left em toRfEdges", () => {
    const rf = toRfEdges([
      {
        id: "e-legacy",
        source: "n-a",
        target: "n-b",
        sourceHandle: "right",
        targetHandle: "left",
        type: "smoothstep",
        data: { source: "human", kind: "default" },
      },
    ])[0]!;
    expect(rf.sourceHandle).toBe("right-s");
    expect(rf.targetHandle).toBe("left-t");
  });

  it("stripUiEphemeralFields omits __toolbarOpen from edge data", () => {
    const rfEdge = toRfEdges([
      {
        id: "e-2",
        source: "n-a",
        target: "n-b",
        type: "smoothstep",
        data: { source: "human", kind: "default" },
      },
    ])[0]!;

    rfEdge.data = {
      ...rfEdge.data,
      __toolbarOpen: true,
    };

    const persisted = toFlowEdge(rfEdge);
    expect(persisted.data).toEqual({ source: "human", kind: "default" });
    expect(
      (persisted.data as Record<string, unknown>).__toolbarOpen
    ).toBeUndefined();
  });

  it("stripUiEphemeralFields removes all __* keys", () => {
    expect(
      stripUiEphemeralFields({
        label: "Ação",
        __toolbarOpen: true,
        __selectedNodeCount: 2,
      })
    ).toEqual({ label: "Ação" });
  });

  it("preserva markerEnd explícito via toRfEdges → toFlowEdge", () => {
    const edges: ReactFlowEdge[] = [
      {
        id: "e1",
        source: "n1",
        target: "n2",
        type: "smoothstep",
        data: { source: "human", kind: "default" },
        markerEnd: {
          type: "arrow",
          width: 16,
          height: 16,
          color: "#8b95a8",
        },
      },
    ];

    const rf = toRfEdges(edges)[0]!;
    const back = toFlowEdge(rf);

    expect(back.type).toBe("smoothstep");
    expect(back.markerEnd).toEqual({
      type: "arrow",
      width: 16,
      height: 16,
      color: "#8b95a8",
    });
  });

  it("preserva markerEnd null (sem seta) via toRfEdges → toFlowEdge → migrate", () => {
    const edges: ReactFlowEdge[] = [
      {
        id: "e1",
        source: "n1",
        target: "n2",
        type: "smoothstep",
        data: { source: "human", kind: "default" },
        markerEnd: null,
      },
    ];

    const rf = toRfEdges(edges)[0]!;
    expect(rf.markerEnd).toBeNull();
    const back = toFlowEdge(rf);
    expect(back.markerEnd).toBeNull();

    const remigrated = migrateReactFlowJson({
      version: 2,
      nodes: [],
      edges: [back],
    });
    expect(remigrated.edges[0]?.markerEnd).toBeNull();
  });

  it("promove controlPoints para top-level; edgePathMode custom permanece efêmero", () => {
    const rf = toRfEdges([
      {
        id: "e-cp",
        source: "n1",
        target: "n2",
        type: "bezier",
        data: {
          source: "human",
          kind: "default",
          controlPoints: [
            { x: 10, y: 20 },
            { x: 30, y: 40 },
          ],
          edgePathMode: "custom",
        },
      },
    ])[0]!;

    const persisted = toFlowEdge(rf);
    expect(persisted.controlPoints).toEqual([
      { x: 10, y: 20 },
      { x: 30, y: 40 },
    ]);
    // "custom" é estado efêmero de UI — não persiste em reactflow_json
    expect(persisted.edgePathMode).toBeUndefined();

    const remigrated = migrateReactFlowJson({
      version: 2,
      nodes: [],
      edges: [persisted],
    });
    expect(remigrated.edges[0]?.controlPoints).toEqual([
      { x: 10, y: 20 },
      { x: 30, y: 40 },
    ]);
    // migrateReactFlowJson pode re-hidratar edgePathMode de data legado
    expect(remigrated.edges[0]?.edgePathMode).toBeDefined();
  });

  it("toRfEdges hidrata controlPoints de top-level para data em runtime", () => {
    const rf = toRfEdges([
      {
        id: "e-cp",
        source: "n1",
        target: "n2",
        type: "bezier",
        data: { source: "human", kind: "default" },
        controlPoints: [{ x: 5, y: 6 }],
        edgePathMode: "custom",
      },
    ])[0]!;

    expect(rf.data?.controlPoints).toEqual([{ x: 5, y: 6 }]);
    expect(rf.data?.edgePathMode).toBe("custom");
  });

  it("toRfNodes→toFlowNode round-trip preserva extent parent", () => {
    const stored = {
      id: "child",
      type: "action",
      position: { x: 10, y: 20 },
      parentNode: "lane-1",
      parentId: "lane-1",
      extent: "parent" as const,
      data: { label: "Filho", source: "human" as const },
    };
    const rf = toRfNodes([stored])[0]!;
    const back = toFlowNode(rf);
    expect(back.extent).toBe("parent");
    expect(back.parentNode).toBe("lane-1");
  });

  it("round-trip completo preserva controlPoints, edgePathMode e labelOffset", () => {
    const stored: ReactFlowEdge = {
      id: "e-full",
      source: "n1",
      target: "n2",
      type: "bezier",
      data: { source: "human", kind: "default" },
      controlPoints: [{ x: 10, y: 20 }],
      edgePathMode: "custom",
      labelOffset: { x: 3, y: 4 },
    };

    const rf = toRfEdges([stored])[0]!;
    const persisted = toFlowEdge(rf);
    const remigrated = migrateReactFlowJson({
      version: 2,
      nodes: [],
      edges: [persisted],
    }).edges[0]!;

    expect(remigrated.controlPoints).toEqual([{ x: 10, y: 20 }]);
    expect(remigrated.edgePathMode).toBe("custom");
    expect(remigrated.labelOffset).toEqual({ x: 3, y: 4 });
  });

  it("toFlowEdge promove labelOffset para top-level e remove de data", () => {
    const rf = toRfEdges([
      {
        id: "e-lo",
        source: "n1",
        target: "n2",
        type: "smoothstep",
        data: {
          source: "human",
          kind: "default",
          labelOffset: { x: 1, y: 2 },
        },
      },
    ])[0]!;

    const persisted = toFlowEdge(rf);
    expect(persisted.labelOffset).toEqual({ x: 1, y: 2 });
    expect(persisted.data.labelOffset).toBeUndefined();
  });

  it("toRfEdges hidrata labelOffset de top-level para data em runtime", () => {
    const rf = toRfEdges([
      {
        id: "e-lo",
        source: "n1",
        target: "n2",
        type: "smoothstep",
        data: { source: "human", kind: "default" },
        labelOffset: { x: 9, y: 10 },
      },
    ])[0]!;

    expect(rf.data?.labelOffset).toEqual({ x: 9, y: 10 });
  });
});
