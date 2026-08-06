import { describe, expect, it } from "vitest";
import type { ImportEdge, ImportNode } from "../types";
import {
  computeDegrees,
  findNodesInCycles,
  resolveTerminalNodeIds,
  toDirectedEdgeKeys,
} from "./graph-topology";

function node(id: string, shape: ImportNode["shape"], label: string, bbox?: ImportNode["bbox"]): ImportNode {
  return { id, shape, label, ...(bbox ? { bbox } : {}) };
}

function edge(id: string, source: string, target: string): ImportEdge {
  return { id, source, target };
}

describe("computeDegrees", () => {
  it("ignora arestas dangling", () => {
    const nodes = [node("a", "rectangle", "A"), node("b", "rectangle", "B")];
    const edges = [
      edge("e1", "a", "b"),
      edge("e2", "missing", "a"),
      edge("e3", "b", "ghost"),
    ];
    const nodeIds = new Set(nodes.map((n) => n.id));
    const { inDegree, outDegree } = computeDegrees(nodeIds, edges);
    expect(inDegree.get("a")).toBe(0);
    expect(outDegree.get("a")).toBe(1);
    expect(inDegree.get("b")).toBe(1);
    expect(outDegree.get("b")).toBe(0);
  });
});

describe("resolveTerminalNodeIds", () => {
  it("ellipse in=0 out>=1 → start; out=0 in>=1 → end", () => {
    const nodes = [
      node("start", "ellipse", "Início"),
      node("end", "ellipse", "Fim"),
      node("mid", "rectangle", "Meio"),
    ];
    const edges = [
      edge("e1", "start", "mid"),
      edge("e2", "mid", "end"),
    ];
    const { startIds, endIds } = resolveTerminalNodeIds(nodes, edges);
    expect(startIds.has("start")).toBe(true);
    expect(endIds.has("end")).toBe(true);
  });

  it("múltiplos starts paralelos: apenas o mais à esquerda marcado start explícito; demais start via fallback (NOR-04)", () => {
    const nodes = [
      node("s2", "ellipse", "Start B", { x: 200, y: 0, width: 80, height: 40 }),
      node("s1", "ellipse", "Start A", { x: 50, y: 0, width: 80, height: 40 }),
      node("s3", "ellipse", "Start C", { x: 400, y: 0, width: 80, height: 40 }),
      node("mid", "rectangle", "Meio"),
    ];
    const edges = [
      edge("e1", "s1", "mid"),
      edge("e2", "s2", "mid"),
      edge("e3", "s3", "mid"),
    ];
    const { startIds, endIds } = resolveTerminalNodeIds(nodes, edges);
    expect(startIds.has("s1")).toBe(true);
    expect(startIds.has("s2")).toBe(true);
    expect(startIds.has("s3")).toBe(true);
    expect(endIds.has("s3")).toBe(false);
  });
});

describe("findNodesInCycles", () => {
  it("detecta ciclo A→B→A", () => {
    const nodeIds = new Set(["a", "b"]);
    const edges = [edge("e1", "a", "b"), edge("e2", "b", "a")];
    const cycleNodes = findNodesInCycles(nodeIds, edges);
    expect(cycleNodes.has("a")).toBe(true);
    expect(cycleNodes.has("b")).toBe(true);
  });
});

describe("toDirectedEdgeKeys", () => {
  it("produz chaves normalizadas src→tgt", () => {
    const graph = {
      nodes: [
        node("n1", "rectangle", "  Foo "),
        node("n2", "rectangle", "Bar"),
      ],
      edges: [edge("e1", "n1", "n2")],
    };
    const labelOf = (id: string) =>
      graph.nodes.find((n) => n.id === id)!.label;
    const keys = toDirectedEdgeKeys(graph, labelOf);
    expect(keys.has("foo→bar")).toBe(true);
  });
});
