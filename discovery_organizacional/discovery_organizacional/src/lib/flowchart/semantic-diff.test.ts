import { describe, expect, it } from "vitest";
import { hasSemanticDiff, normalizeFlowJsonForCompare } from "./semantic-diff";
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

const base: ReactFlowJson = {
  version: 1,
  nodes: [node("n1", "Etapa", 0, 0)],
  edges: [],
};

describe("hasSemanticDiff", () => {
  it("retorna false para null/undefined", () => {
    expect(hasSemanticDiff(null, base)).toBe(false);
    expect(hasSemanticDiff(base, null)).toBe(false);
  });

  it("ignora diferença só de width/measured após normalização", () => {
    const withVolatile: ReactFlowJson = {
      ...base,
      nodes: [
        node("n1", "Etapa", 0, 0, "human", {
          width: 200,
          height: 80,
          measured: { width: 200, height: 80 },
        } as Partial<ReactFlowNode>),
      ],
    };
    expect(hasSemanticDiff(withVolatile, base)).toBe(false);
  });

  it("detecta mudança só de posição", () => {
    const moved: ReactFlowJson = {
      version: 1,
      nodes: [node("n1", "Etapa", 120, 40)],
      edges: [],
    };
    expect(hasSemanticDiff(moved, base)).toBe(true);
  });

  it("detecta nó adicional", () => {
    const extra: ReactFlowJson = {
      version: 1,
      nodes: [node("n1", "Etapa"), node("n2", "Novo")],
      edges: [],
    };
    expect(hasSemanticDiff(extra, base)).toBe(true);
  });

  it("detecta source ai-generated → ai-reviewed", () => {
    const reviewed: ReactFlowJson = {
      version: 1,
      nodes: [node("n1", "Etapa", 0, 0, "ai-reviewed")],
      edges: [],
    };
    const generated: ReactFlowJson = {
      version: 1,
      nodes: [node("n1", "Etapa", 0, 0, "ai-generated")],
      edges: [],
    };
    expect(hasSemanticDiff(reviewed, generated)).toBe(true);
  });

  it("detecta label alterada", () => {
    const changed: ReactFlowJson = {
      version: 1,
      nodes: [node("n1", "Etapa renomeada")],
      edges: [],
    };
    expect(hasSemanticDiff(changed, base)).toBe(true);
  });

  it("normalizeFlowJsonForCompare preserva posição e data", () => {
    const norm = normalizeFlowJsonForCompare(base);
    expect(norm.nodes[0].position).toEqual({ x: 0, y: 0 });
    expect(norm.nodes[0].data.label).toBe("Etapa");
  });

  it("detecta mudança em richtextContent", () => {
    const a: ReactFlowJson = {
      version: 2,
      nodes: [
        node("sp", "Sub", 0, 0, "human", {
          type: "subprocess",
          richtextContent: "<p>Antes</p>",
        }),
      ],
      edges: [],
    };
    const b: ReactFlowJson = {
      ...a,
      nodes: [
        {
          ...a.nodes[0]!,
          richtextContent: "<p>Depois</p>",
        },
      ],
    };
    expect(hasSemanticDiff(b, a)).toBe(true);
  });

  it("detecta mudança em extent", () => {
    const a: ReactFlowJson = {
      version: 2,
      nodes: [node("c", "Etapa", 0, 0, "human", { extent: "parent" })],
      edges: [],
    };
    const b: ReactFlowJson = {
      version: 2,
      nodes: [node("c", "Etapa", 0, 0, "human")],
      edges: [],
    };
    expect(hasSemanticDiff(a, b)).toBe(true);
  });

  it("detecta segunda edge no mesmo par (multi-edge CONN-03)", () => {
    const published: ReactFlowJson = {
      version: 2,
      nodes: [node("a", "A"), node("b", "B")],
      edges: [
        {
          id: "e1",
          source: "a",
          target: "b",
          type: "smoothstep",
          data: { source: "human", kind: "default" },
        },
      ],
    };
    const withSecond: ReactFlowJson = {
      ...published,
      edges: [
        ...published.edges,
        {
          id: "e2",
          source: "a",
          target: "b",
          type: "smoothstep",
          data: { source: "human", kind: "default" },
        },
      ],
    };
    expect(hasSemanticDiff(withSecond, published)).toBe(true);
  });

  it("detecta mudança em labelOffset", () => {
    const baseEdge = {
      id: "e1",
      source: "a",
      target: "b",
      type: "smoothstep" as const,
      data: { source: "human" as const, kind: "default" as const },
    };
    const a: ReactFlowJson = {
      version: 2,
      nodes: [node("a", "A"), node("b", "B")],
      edges: [{ ...baseEdge, labelOffset: { x: 0, y: 0 } }],
    };
    const b: ReactFlowJson = {
      version: 2,
      nodes: [node("a", "A"), node("b", "B")],
      edges: [{ ...baseEdge, labelOffset: { x: 10, y: 5 } }],
    };
    expect(hasSemanticDiff(b, a)).toBe(true);
  });

  it("detecta mudança em controlPoints e edgePathMode", () => {
    const baseEdge = {
      id: "e1",
      source: "a",
      target: "b",
      type: "smoothstep" as const,
      data: { source: "human" as const, kind: "default" as const },
    };
    const a: ReactFlowJson = {
      version: 2,
      nodes: [node("a", "A"), node("b", "B")],
      edges: [
        {
          ...baseEdge,
          controlPoints: [{ x: 1, y: 2 }],
          edgePathMode: "custom",
        },
      ],
    };
    const b: ReactFlowJson = {
      version: 2,
      nodes: [node("a", "A"), node("b", "B")],
      edges: [baseEdge],
    };
    expect(hasSemanticDiff(a, b)).toBe(true);
  });
});
