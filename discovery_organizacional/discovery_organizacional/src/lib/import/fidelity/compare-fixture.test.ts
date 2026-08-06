import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/flowchart/layout-dagre", () => ({
  applyDagreLayout: <T extends { position: { x: number; y: number } }>(
    nodes: T[]
  ) =>
    nodes.map((n, i) => ({
      ...n,
      position: { x: i * 200, y: 0 },
    })),
}));

import golden from "../__fixtures__/003-negocios-account-plan.golden.json";
import type { ImportGraph } from "../types";
import type { GoldenFixture } from "./types";
import { compareFixture } from "./compare-fixture";

function asImportGraph(data: unknown): ImportGraph {
  return data as ImportGraph;
}

function nodeIdByLabel(graph: ImportGraph, label: string): string {
  const node = graph.nodes.find((n) => n.label === label);
  if (!node) throw new Error(`Nó não encontrado: ${label}`);
  return node.id;
}

function edgeIdWithLabel(
  graph: ImportGraph,
  label: string,
  sourceId?: string
): string {
  const edge = graph.edges.find(
    (e) =>
      e.label === label && (sourceId === undefined || e.source === sourceId)
  );
  if (!edge) throw new Error(`Aresta não encontrada: ${label}`);
  return edge.id;
}

describe("compareFixture — gate métrico", () => {
  const goldenGraph = asImportGraph(golden);
  const qualId = () => nodeIdByLabel(goldenGraph, "Qualificação");
  const simFromQualEdgeId = () => edgeIdWithLabel(goldenGraph, "Sim", qualId());

  it("passa quando actual === golden", () => {
    const result = compareFixture(goldenGraph, goldenGraph);
    expect(result.pass).toBe(true);
    expect(result.metrics.edgeF1).toBe(1);
    expect(result.metrics.typeAccuracy).toBe(1);
  });

  it("falha quando contagem de nós diverge (FID-01)", () => {
    const actual = {
      ...goldenGraph,
      nodes: goldenGraph.nodes.slice(0, -1),
    };
    const result = compareFixture(actual, goldenGraph);
    expect(result.pass).toBe(false);
    expect(result.metrics.nodeCountMatch).toBe(false);
  });

  it("falha quando metade das arestas removidas (edge F1 < 0.8)", () => {
    const actual = {
      ...goldenGraph,
      edges: goldenGraph.edges.slice(0, Math.ceil(goldenGraph.edges.length / 2)),
    };
    const result = compareFixture(actual, goldenGraph);
    expect(result.pass).toBe(false);
    expect(result.metrics.edgeF1).toBeLessThan(0.8);
  });

  it("falha quando shape de nó matched altera type accuracy", () => {
    const actual = {
      ...goldenGraph,
      nodes: goldenGraph.nodes.map((n) =>
        n.id === qualId() ? { ...n, shape: "rectangle" as const } : n
      ),
    };
    const result = compareFixture(actual, goldenGraph);
    expect(result.pass).toBe(false);
    expect(result.metrics.typeAccuracy).toBeLessThan(1);
  });

  it("ignora labels de aresta no F1 (D-14)", () => {
    const actual = {
      ...goldenGraph,
      edges: goldenGraph.edges.map((e) =>
        e.label ? { ...e, label: "Não" } : e
      ),
    };
    const result = compareFixture(actual, goldenGraph);
    expect(result.metrics.edgeF1).toBe(1);
  });

  it("golden self-compare → branchLabelAccuracy 1", () => {
    const result = compareFixture(goldenGraph, goldenGraph);
    expect(result.metrics.branchLabelAccuracy).toBe(1);
    expect(result.metrics.branchLabelEligible).toBeGreaterThan(0);
  });

  it("label divergente reduz branchLabelAccuracy e falha pass", () => {
    const actual = {
      ...goldenGraph,
      edges: goldenGraph.edges.map((e) =>
        e.id === simFromQualEdgeId() ? { ...e, label: "Talvez" } : e
      ),
    };
    const result = compareFixture(actual, goldenGraph);
    expect(result.metrics.branchLabelAccuracy).toBeLessThan(1);
    expect(result.pass).toBe(false);
  });

  it("golden com label Sim, actual Sim → branchLabelAccuracy 1", () => {
    const actual = {
      ...goldenGraph,
      edges: goldenGraph.edges.map((e) =>
        e.id === simFromQualEdgeId() ? { ...e, label: "Sim" } : e
      ),
    };
    const result = compareFixture(actual, goldenGraph);
    expect(result.metrics.branchLabelAccuracy).toBe(1);
  });
});

describe("compareFixture — commentCoverage (FID-02)", () => {
  const goldenWithRefs = golden as GoldenFixture;
  const graph = asImportGraph(golden);
  const prospecId = nodeIdByLabel(graph, "Fluxo de prospecção institucional");
  const qualId = nodeIdByLabel(graph, "Qualificação");

  it("sem persistedComments: eligible 0 e ratio 1", () => {
    const graph = asImportGraph(golden);
    const result = compareFixture(graph, goldenWithRefs);
    expect(result.metrics.commentCoverageEligible).toBe(0);
    expect(result.metrics.commentCoverageRatio).toBe(1);
    expect(result.pass).toBe(true);
  });

  it("cobertura total quando ambos refs têm comentários", () => {
    const graph = asImportGraph(golden);
    const result = compareFixture(
      graph,
      goldenWithRefs,
      undefined,
      [{ node_id: prospecId }, { node_id: qualId }]
    );
    expect(result.metrics.commentCoverageEligible).toBe(2);
    expect(result.metrics.commentCoverageMatches).toBe(2);
    expect(result.metrics.commentCoverageRatio).toBe(1);
    expect(result.pass).toBe(true);
  });

  it("cobertura parcial (1 de 2) → ratio 0.5 e pass false", () => {
    const graph = asImportGraph(golden);
    const result = compareFixture(
      graph,
      goldenWithRefs,
      undefined,
      [{ node_id: prospecId }]
    );
    expect(result.metrics.commentCoverageRatio).toBe(0.5);
    expect(result.pass).toBe(false);
  });

  it("node_id null não conta em commentCoverageMatches", () => {
    const graph = asImportGraph(golden);
    const result = compareFixture(
      graph,
      goldenWithRefs,
      undefined,
      [{ node_id: null }, { node_id: prospecId }]
    );
    expect(result.metrics.commentCoverageMatches).toBe(1);
    expect(result.metrics.commentCoverageRatio).toBe(0.5);
  });
});
