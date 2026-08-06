import { describe, expect, it } from "vitest";
import {
  CURRENT_REACTFLOW_JSON_VERSION,
  migrateReactFlowJson,
} from "./migrate-reactflow-json";
import type { ReactFlowJson, ReactFlowNode } from "@/types/flowchart";

function node(
  id: string,
  label: string,
  x = 0,
  y = 0,
  source: "human" | "ai-generated" | "ai-reviewed" = "human",
  extra?: Partial<ReactFlowNode>
): ReactFlowNode {
  return {
    id,
    type: "action",
    position: { x, y },
    data: { label, source },
    ...extra,
  };
}

const legacyV1: ReactFlowJson = {
  version: 1,
  nodes: [node("n1", "Etapa", 0, 0)],
  edges: [],
};

describe("migrateReactFlowJson", () => {
  it("migra JSON v1 legado para version 2 preservando nodes/edges", () => {
    const result = migrateReactFlowJson(legacyV1);
    expect(result.version).toBe(2);
    expect(result.nodes).toHaveLength(1);
    expect(result.nodes[0]?.id).toBe("n1");
    expect(result.nodes[0]?.data.label).toBe("Etapa");
    expect(result.edges).toEqual([]);
  });

  it("trata {} e null sem lançar exceção", () => {
    expect(migrateReactFlowJson({})).toEqual({
      version: 2,
      nodes: [],
      edges: [],
    });
    expect(migrateReactFlowJson(null)).toEqual({
      version: 2,
      nodes: [],
      edges: [],
    });
  });

  it("aplica default data.label vazio quando ausente", () => {
    const result = migrateReactFlowJson({
      version: 1,
      nodes: [{ id: "n1", type: "action", position: { x: 0, y: 0 }, data: {} }],
      edges: [],
    });
    expect(result.nodes[0]?.data.label).toBe("");
  });

  it("aplica default markerEnd quando ausente", () => {
    const result = migrateReactFlowJson({
      version: 1,
      nodes: [],
      edges: [
        {
          id: "e1",
          source: "a",
          target: "b",
          type: "smoothstep",
          data: { source: "human", kind: "default" },
        },
      ],
    });
    expect(result.edges[0]?.markerEnd).toEqual({
      type: "arrowclosed",
      width: 16,
      height: 16,
    });
  });

  it("aplica default type smoothstep quando ausente", () => {
    const result = migrateReactFlowJson({
      version: 1,
      nodes: [],
      edges: [
        {
          id: "e1",
          source: "a",
          target: "b",
          data: { source: "human", kind: "default" },
        },
      ],
    });
    expect(result.edges[0]?.type).toBe("smoothstep");
  });

  it("aplica default edge.data quando ausente", () => {
    const result = migrateReactFlowJson({
      version: 1,
      nodes: [],
      edges: [
        {
          id: "e1",
          source: "a",
          target: "b",
          type: "smoothstep",
        },
      ],
    });
    expect(result.edges[0]?.data).toEqual({
      source: "human",
      kind: "default",
    });
  });

  it("é idempotente para fixture v1", () => {
    const once = migrateReactFlowJson(legacyV1);
    const twice = migrateReactFlowJson(once);
    expect(twice).toEqual(once);
  });

  it("preserva campos v2 pass-through", () => {
    const result = migrateReactFlowJson({
      version: 2,
      nodes: [
        {
          id: "n1",
          type: "action",
          position: { x: 0, y: 0 },
          data: { label: "Rich", source: "human" },
          richtextContent: "<p>html</p>",
        },
      ],
      edges: [
        {
          id: "e1",
          source: "n1",
          target: "n2",
          type: "smoothstep",
          sourceHandle: "out",
          data: { source: "human", kind: "default" },
          markerEnd: { type: "arrowclosed", width: 20, height: 20 },
        },
      ],
    });
    expect(result.nodes[0]?.richtextContent).toBe("<p>html</p>");
    expect(result.edges[0]?.sourceHandle).toBe("out");
    expect(result.edges[0]?.markerEnd).toEqual({
      type: "arrowclosed",
      width: 20,
      height: 20,
    });
  });

  it("preserva markerEnd null (sem seta explícita)", () => {
    const result = migrateReactFlowJson({
      version: 2,
      nodes: [],
      edges: [
        {
          id: "e1",
          source: "a",
          target: "b",
          type: "smoothstep",
          data: { source: "human", kind: "default" },
          markerEnd: null,
        },
      ],
    });
    expect(result.edges[0]?.markerEnd).toBeNull();
  });

  it("exporta CURRENT_REACTFLOW_JSON_VERSION = 2", () => {
    expect(CURRENT_REACTFLOW_JSON_VERSION).toBe(2);
  });

  it("preserva extent parent em migrateNode", () => {
    const result = migrateReactFlowJson({
      version: 2,
      nodes: [
        {
          id: "child",
          type: "action",
          position: { x: 10, y: 20 },
          parentNode: "parent",
          extent: "parent",
          data: { label: "Filho", source: "human" },
        },
      ],
      edges: [],
    });
    expect(result.nodes[0]?.extent).toBe("parent");
  });

  it("preserva controlPoints apenas em data (legado) via migrateEdge", () => {
    const result = migrateReactFlowJson({
      version: 2,
      nodes: [],
      edges: [
        {
          id: "e1",
          source: "a",
          target: "b",
          type: "bezier",
          data: {
            source: "human",
            kind: "default",
            controlPoints: [{ x: 1, y: 2 }],
            edgePathMode: "custom",
          },
        },
      ],
    });
    expect(result.edges[0]?.controlPoints).toEqual([{ x: 1, y: 2 }]);
    expect(result.edges[0]?.edgePathMode).toBe("custom");
  });

  it("preserva labelOffset top-level em migrateEdge", () => {
    const result = migrateReactFlowJson({
      version: 2,
      nodes: [],
      edges: [
        {
          id: "e1",
          source: "a",
          target: "b",
          type: "smoothstep",
          labelOffset: { x: 3, y: 4 },
          data: { source: "human", kind: "default" },
        },
      ],
    });
    expect(result.edges[0]?.labelOffset).toEqual({ x: 3, y: 4 });
  });

  it("promove labelOffset de data para top-level em migrateEdge", () => {
    const result = migrateReactFlowJson({
      version: 2,
      nodes: [],
      edges: [
        {
          id: "e1",
          source: "a",
          target: "b",
          type: "smoothstep",
          data: {
            source: "human",
            kind: "default",
            labelOffset: { x: 5, y: 6 },
          },
        },
      ],
    });
    expect(result.edges[0]?.labelOffset).toEqual({ x: 5, y: 6 });
  });

  it("não adiciona labelOffset quando ausente no input", () => {
    const result = migrateReactFlowJson({
      version: 2,
      nodes: [],
      edges: [
        {
          id: "e1",
          source: "a",
          target: "b",
          type: "smoothstep",
          data: { source: "human", kind: "default" },
        },
      ],
    });
    expect(result.edges[0]?.labelOffset).toBeUndefined();
  });

  it("rejeita labelOffset com NaN", () => {
    const result = migrateReactFlowJson({
      version: 2,
      nodes: [],
      edges: [
        {
          id: "e1",
          source: "a",
          target: "b",
          type: "smoothstep",
          labelOffset: { x: NaN, y: 0 },
          data: { source: "human", kind: "default" },
        },
      ],
    });
    expect(result.edges[0]?.labelOffset).toBeUndefined();
  });

  it("preserva campos v2.9 operacionais em migrateNodeData e migrateEdgeData", () => {
    const result = migrateReactFlowJson({
      version: 2,
      nodes: [
        {
          id: "n1",
          type: "action",
          position: { x: 0, y: 0 },
          data: {
            label: "Etapa",
            source: "human",
            duration_minutes: 15,
            sla_minutes: 30,
            responsible_ids: ["r1", "r2"],
            system_ids: ["s1"],
            show_transfer_animations: true,
          },
        },
      ],
      edges: [
        {
          id: "e1",
          source: "n1",
          target: "n2",
          type: "smoothstep",
          data: {
            source: "human",
            kind: "default",
            transfer_frequency: { count: 12, period: "day" },
            show_transfer_animation: false,
          },
        },
      ],
    });
    expect(result.nodes[0]?.data.duration_minutes).toBe(15);
    expect(result.nodes[0]?.data.sla_minutes).toBe(30);
    expect(result.nodes[0]?.data.responsible_ids).toEqual(["r1", "r2"]);
    expect(result.nodes[0]?.data.system_ids).toEqual(["s1"]);
    expect(result.nodes[0]?.data.show_transfer_animations).toBe(true);
    expect(result.edges[0]?.data.transfer_frequency).toEqual({
      count: 12,
      period: "day",
    });
    expect(result.edges[0]?.data.show_transfer_animation).toBe(false);
  });

  it("preserva apenas accent_color hex #RRGGBB em migrateNodeData", () => {
    const result = migrateReactFlowJson({
      version: 2,
      nodes: [
        {
          id: "valid",
          type: "subprocess",
          position: { x: 0, y: 0 },
          data: {
            label: "Subprocesso",
            source: "human",
            accent_color: "#a78bfa",
            automation_group: { scope: "partial" },
          },
        },
        {
          id: "absent",
          type: "subprocess",
          position: { x: 0, y: 0 },
          data: { label: "Sem cor", source: "human" },
        },
        {
          id: "named",
          type: "subprocess",
          position: { x: 0, y: 0 },
          data: { label: "Nome", source: "human", accent_color: "red" },
        },
        {
          id: "short",
          type: "subprocess",
          position: { x: 0, y: 0 },
          data: { label: "Curto", source: "human", accent_color: "#fff" },
        },
        {
          id: "script",
          type: "subprocess",
          position: { x: 0, y: 0 },
          data: {
            label: "Script",
            source: "human",
            accent_color: "javascript:alert(1)",
          },
        },
        {
          id: "null",
          type: "subprocess",
          position: { x: 0, y: 0 },
          data: { label: "Null", source: "human", accent_color: null },
        },
      ],
      edges: [],
    });

    expect(result.nodes[0]?.data.accent_color).toBe("#a78bfa");
    expect(result.nodes[0]?.data.automation_group).toEqual({
      scope: "partial",
    });
    expect(result.nodes[1]?.data.accent_color).toBeUndefined();
    expect(result.nodes[2]?.data.accent_color).toBeUndefined();
    expect(result.nodes[3]?.data.accent_color).toBeUndefined();
    expect(result.nodes[4]?.data.accent_color).toBeUndefined();
    expect(result.nodes[5]?.data.accent_color).toBeUndefined();
  });

  it("migrate é idempotente para controlPoints, edgePathMode, labelOffset e extent parent", () => {
    const fixture = {
      version: 2 as const,
      nodes: [
        {
          id: "child",
          type: "action",
          position: { x: 10, y: 20 },
          parentNode: "parent",
          extent: "parent",
          data: { label: "Filho", source: "human" },
        },
      ],
      edges: [
        {
          id: "e1",
          source: "a",
          target: "b",
          type: "bezier",
          controlPoints: [{ x: 1, y: 2 }],
          edgePathMode: "custom",
          labelOffset: { x: 7, y: 8 },
          data: { source: "human", kind: "default" },
        },
      ],
    };
    const once = migrateReactFlowJson(fixture);
    const twice = migrateReactFlowJson(once);
    expect(twice).toEqual(once);
  });
});
