import { describe, expect, it } from "vitest";
import ellipseMilestonesFixture from "../__fixtures__/ellipse-milestones.json";
import type { ImportBBox, ImportEdge, ImportNode, ImportNodeShape } from "../types";
import { resolveTerminalNodeIds } from "../fidelity/graph-topology";
import {
  classifyGraphNodes,
  classifyShapeToFlowType,
} from "./classify-node-type";

const ellipseMilestones = ellipseMilestonesFixture as {
  nodes: ImportNode[];
  edges: ImportEdge[];
};

function importNode(
  id: string,
  shape: ImportNodeShape,
  label: string,
  bbox?: ImportBBox
): ImportNode {
  return { id, shape, label, ...(bbox ? { bbox } : {}) };
}

function edge(id: string, source: string, target: string): ImportEdge {
  return { id, source, target };
}

describe("classifyShapeToFlowType", () => {
  it("retângulo com ? no label permanece action", () => {
    expect(classifyShapeToFlowType("rectangle", "Crédito aprovado?")).toBe(
      "action"
    );
  });

  it("sticky com ? no label permanece action", () => {
    expect(classifyShapeToFlowType("sticky", "Qualquer texto?")).toBe(
      "action"
    );
  });

  it("losango vira decision independente do label (Sim)", () => {
    expect(classifyShapeToFlowType("rhombus", "Sim")).toBe("decision");
  });

  it("losango vira decision sem interrogação no label", () => {
    expect(classifyShapeToFlowType("rhombus", "sem interrogação")).toBe(
      "decision"
    );
  });

  it("parallelogram → system", () => {
    expect(classifyShapeToFlowType("parallelogram", "SAP")).toBe("system");
  });

  it("trapezoid → data", () => {
    expect(classifyShapeToFlowType("trapezoid", "Planilha")).toBe("data");
  });

  it("card → denseCard", () => {
    expect(classifyShapeToFlowType("card", "Card denso")).toBe("denseCard");
  });

  it("unknown → action", () => {
    expect(classifyShapeToFlowType("unknown", "")).toBe("action");
  });
});

describe("classifyGraphNodes — resolveTerminalType via topologia", () => {
  it("ellipse in-degree 0, out-degree >= 1 → start", () => {
    const nodes = [
      importNode("start", "ellipse", "Início"),
      importNode("a1", "rectangle", "Ação"),
    ];
    const edges = [edge("e1", "start", "a1")];
    const types = classifyGraphNodes(nodes, edges);
    expect(types.get("start")).toBe("start");
    expect(types.get("a1")).toBe("action");
  });

  it("ellipse out-degree 0, in-degree >= 1 → end", () => {
    const nodes = [
      importNode("a1", "rectangle", "Ação"),
      importNode("end", "ellipse", "Fim"),
    ];
    const edges = [edge("e1", "a1", "end")];
    const types = classifyGraphNodes(nodes, edges);
    expect(types.get("end")).toBe("end");
    expect(types.get("a1")).toBe("action");
  });

  it("único oval no grafo → start (default BPM)", () => {
    const nodes = [importNode("solo", "ellipse", "Evento isolado")];
    const types = classifyGraphNodes(nodes, []);
    expect(types.get("solo")).toBe("start");
  });

  it("múltiplos ovais ambíguos: mais à esquerda (menor X) → start; intermediário não vira end (NOR-04)", () => {
    const nodes = [
      importNode("oval-right", "ellipse", "Oval B", { x: 200, y: 0, width: 80, height: 40 }),
      importNode("oval-left", "ellipse", "Oval A", { x: 0, y: 0, width: 80, height: 40 }),
      importNode("mid", "rectangle", "Meio"),
    ];
    const edges = [
      edge("e1", "oval-left", "mid"),
      edge("e2", "oval-right", "mid"),
    ];
    const types = classifyGraphNodes(nodes, edges);
    expect(types.get("oval-left")).toBe("start");
    expect(types.get("oval-right")).toBe("start");
  });

  it("cadeia m1→act→m2: marco intermediário m2 é start, não end (NOR-04)", () => {
    const types = classifyGraphNodes(
      ellipseMilestones.nodes,
      ellipseMilestones.edges
    );
    expect(types.get("m1")).toBe("start");
    expect(types.get("m2")).toBe("start");
    expect(types.get("act")).toBe("action");
  });

  it("resolveTerminalNodeIds espelha classifyGraphNodes (D-02)", () => {
    const { startIds, endIds } = resolveTerminalNodeIds(
      ellipseMilestones.nodes,
      ellipseMilestones.edges
    );
    const types = classifyGraphNodes(
      ellipseMilestones.nodes,
      ellipseMilestones.edges
    );
    for (const n of ellipseMilestones.nodes) {
      if (n.shape !== "ellipse") continue;
      const type = types.get(n.id);
      if (type === "start") expect(startIds.has(n.id)).toBe(true);
      if (type === "end") expect(endIds.has(n.id)).toBe(true);
    }
    expect(startIds.has("m2")).toBe(true);
    expect(endIds.has("m2")).toBe(false);
  });
});
