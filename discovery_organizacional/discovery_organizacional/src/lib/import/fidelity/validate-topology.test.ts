import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import sampleGraph from "../__fixtures__/sample-import-graph.json";
import type { ImportBBox, ImportEdge, ImportGraph, ImportNode, ImportNodeShape } from "../types";
import { validateTopology } from "./validate-topology";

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

function loadFixture(name: string): ImportGraph {
  return JSON.parse(
    readFileSync(join(__dirname, "../__fixtures__/invalid-graphs", name), "utf-8")
  ) as ImportGraph;
}

describe("validateTopology — avisos BPM (não bloqueiam)", () => {
  it("start com aresta de entrada gera warning START_HAS_INCOMING", () => {
    const result = validateTopology(loadFixture("start-with-incoming.json"));
    expect(result.ok).toBe(true);
    expect(result.warnings.some((w) => w.code === "START_HAS_INCOMING")).toBe(true);
    expect(result.warnings[0]?.message).toMatch(/entrada/i);
  });

  it("dois starts paralelos não geram END_HAS_OUTGOING falso (NOR-04)", () => {
    const result = validateTopology(loadFixture("end-with-outgoing.json"));
    expect(result.ok).toBe(true);
    expect(result.warnings.some((w) => w.code === "END_HAS_OUTGOING")).toBe(
      false
    );
  });

  it("rhombus sem saídas gera warning DECISION_WRONG_OUT_DEGREE (NOR-03)", () => {
    const graph: ImportGraph = {
      nodes: [
        importNode("start", "ellipse", "Início"),
        importNode("decision", "rhombus", "Decidir?"),
      ],
      edges: [edge("e1", "start", "decision")],
    };
    const result = validateTopology(graph);
    expect(result.ok).toBe(true);
    expect(result.warnings.some((w) => w.code === "DECISION_WRONG_OUT_DEGREE")).toBe(true);
  });

  it("rhombus com 3 saídas não gera DECISION_WRONG_OUT_DEGREE (NOR-03)", () => {
    const graph: ImportGraph = {
      nodes: [
        importNode("gw", "rhombus", "Prospecção"),
        importNode("a", "rectangle", "A"),
        importNode("b", "rectangle", "B"),
        importNode("c", "rectangle", "C"),
      ],
      edges: [
        edge("e1", "gw", "a"),
        edge("e2", "gw", "b"),
        edge("e3", "gw", "c"),
      ],
    };
    const result = validateTopology(graph);
    expect(result.warnings.some((w) => w.code === "DECISION_WRONG_OUT_DEGREE")).toBe(false);
  });
});

describe("validateTopology — warnings only", () => {
  it("órfão passa com warning ORPHAN_NODE", () => {
    const result = validateTopology(loadFixture("orphan-node.json"));
    expect(result.ok).toBe(true);
    expect(result.warnings.some((w) => w.code === "ORPHAN_NODE")).toBe(true);
  });

  it("ciclo passa com warning CYCLE_DETECTED", () => {
    const graph: ImportGraph = {
      nodes: [
        importNode("a", "rectangle", "A"),
        importNode("b", "rectangle", "B"),
        importNode("c", "rectangle", "C"),
      ],
      edges: [
        edge("e1", "a", "b"),
        edge("e2", "b", "c"),
        edge("e3", "c", "a"),
      ],
      method: "mock",
    };
    const result = validateTopology(graph);
    expect(result.ok).toBe(true);
    expect(result.warnings.some((w) => w.code === "CYCLE_DETECTED")).toBe(true);
  });

  it("grafo vazio passa com warning EMPTY_GRAPH", () => {
    const result = validateTopology({ nodes: [], edges: [] });
    expect(result.ok).toBe(true);
    expect(result.warnings.some((w) => w.code === "EMPTY_GRAPH")).toBe(true);
  });

  it("divergência de contagem gera warning COUNT_MISMATCH", () => {
    const graph = loadFixture("orphan-node.json");
    const result = validateTopology(graph, { expectedNodeCount: 99 });
    expect(result.ok).toBe(true);
    expect(result.warnings.some((w) => w.code === "COUNT_MISMATCH")).toBe(true);
  });

  it("sample-import-graph válido passa", () => {
    const result = validateTopology(sampleGraph as ImportGraph);
    expect(result.ok).toBe(true);
    expect(result.errors).toHaveLength(0);
  });
});
