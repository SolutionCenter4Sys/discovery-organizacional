import { describe, expect, it } from "vitest";
import {
  hydrateEdgesWithDefaultHandles,
  inferEdgeHandles,
} from "./infer-edge-handles";
import type { ReactFlowEdge, ReactFlowNode } from "@/types";

function node(
  id: string,
  x: number,
  y: number,
  width = 150,
  height = 60
): ReactFlowNode {
  return {
    id,
    type: "action",
    position: { x, y },
    width,
    height,
    data: { label: id, source: "human" },
  };
}

function edge(source: string, target: string): ReactFlowEdge {
  return {
    id: `${source}-${target}`,
    source,
    target,
    type: "smoothstep",
    data: { source: "human", kind: "default" },
  };
}

describe("inferEdgeHandles", () => {
  it("usa right→left quando o alvo está à direita", () => {
    expect(inferEdgeHandles(node("a", 0, 0), node("b", 300, 0))).toEqual({
      sourceHandle: "right-s",
      targetHandle: "left-t",
    });
  });

  it("usa left→right quando o alvo está à esquerda", () => {
    expect(inferEdgeHandles(node("a", 300, 0), node("b", 0, 0))).toEqual({
      sourceHandle: "left-s",
      targetHandle: "right-t",
    });
  });

  it("usa bottom→top quando o deslocamento vertical domina", () => {
    expect(inferEdgeHandles(node("a", 0, 0), node("b", 20, 200))).toEqual({
      sourceHandle: "bottom-s",
      targetHandle: "top-t",
    });
  });
});

describe("hydrateEdgesWithDefaultHandles", () => {
  it("preenche handles ausentes sem alterar arestas que já têm handles", () => {
    const nodes = [node("a", 0, 0), node("b", 300, 0)];
    const hydrated = hydrateEdgesWithDefaultHandles(nodes, [edge("a", "b")]);
    expect(hydrated[0]?.sourceHandle).toBe("right-s");
    expect(hydrated[0]?.targetHandle).toBe("left-t");

    const withHandles: ReactFlowEdge = {
      ...edge("a", "b"),
      sourceHandle: "top-s",
      targetHandle: "bottom-t",
    };
    const preserved = hydrateEdgesWithDefaultHandles(nodes, [withHandles]);
    expect(preserved[0]?.sourceHandle).toBe("top-s");
    expect(preserved[0]?.targetHandle).toBe("bottom-t");
  });
});
