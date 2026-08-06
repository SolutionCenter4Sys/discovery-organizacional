import { describe, expect, it } from "vitest";
import { diffFlowcharts } from "./diff-flowchart";
import type { ReactFlowJson, ReactFlowNode } from "@/types/flowchart";

function node(
  id: string,
  label: string,
  x = 0,
  y = 0
): ReactFlowNode {
  return {
    id,
    type: "action",
    position: { x, y },
    data: { label, source: "human" },
  };
}

describe("diffFlowcharts", () => {
  it("detecta added, removed e modified em nós", () => {
    const fixtureA: ReactFlowJson = {
      version: 1,
      nodes: [node("n1", "Início"), node("n2", "Processar")],
      edges: [],
    };

    const fixtureB: ReactFlowJson = {
      version: 1,
      nodes: [node("n1", "Início alterado"), node("n3", "Novo")],
      edges: [],
    };

    const diff = diffFlowcharts(fixtureA, fixtureB);

    expect(diff.summary.added).toBe(1);
    expect(diff.summary.removed).toBe(1);
    expect(diff.summary.modified).toBe(1);
    expect(diff.summary.layoutOnly).toBe(0);

    expect(diff.nodes.find((n) => n.id === "n3")?.kind).toBe("added");
    expect(diff.nodes.find((n) => n.id === "n2")?.kind).toBe("removed");
    expect(diff.nodes.find((n) => n.id === "n1")?.kind).toBe("modified");
  });

  it("ignora mudança só de posição quando includeLayoutChanges é false", () => {
    const a: ReactFlowJson = {
      version: 1,
      nodes: [node("n1", "Etapa", 0, 0)],
      edges: [],
    };
    const b: ReactFlowJson = {
      version: 1,
      nodes: [node("n1", "Etapa", 120, 80)],
      edges: [],
    };

    const diff = diffFlowcharts(a, b);

    expect(diff.summary.modified).toBe(0);
    expect(diff.summary.layoutOnly).toBe(0);
    expect(diff.nodes).toHaveLength(0);
  });

  it("conta layout-only quando includeLayoutChanges é true", () => {
    const a: ReactFlowJson = {
      version: 1,
      nodes: [node("n1", "Etapa", 0, 0)],
      edges: [],
    };
    const b: ReactFlowJson = {
      version: 1,
      nodes: [node("n1", "Etapa", 120, 80)],
      edges: [],
    };

    const diff = diffFlowcharts(a, b, { includeLayoutChanges: true });

    expect(diff.summary.modified).toBe(0);
    expect(diff.summary.layoutOnly).toBe(1);
    expect(diff.nodes[0]?.kind).toBe("layout-only");
  });
});
