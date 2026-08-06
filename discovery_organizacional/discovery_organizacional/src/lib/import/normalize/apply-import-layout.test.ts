import { describe, expect, it, vi } from "vitest";
import partialBboxFixture from "../__fixtures__/partial-bbox-graph.json";
import type { ImportGraph, ImportNode } from "../types";
import type { ReactFlowEdge, ReactFlowNode } from "@/types";
import {
  BBOX_THRESHOLD,
  MICRO_BBOX_MAX_HEIGHT,
  MICRO_BBOX_MAX_WIDTH,
  bboxesUnreliableForPreserve,
  resolveImportLayout,
  resolveImportNodeSize,
} from "./apply-import-layout";
import { nodeSizeFallback } from "@/lib/flowchart/node-size-fallback";

vi.mock("@/lib/flowchart/layout-dagre", () => ({
  applyDagreLayout: vi.fn(
    <T extends { id: string; position: { x: number; y: number } }>(nodes: T[]) =>
      nodes.map((n, i) => ({
        ...n,
        position: { x: i * 200, y: 0 },
      }))
  ),
}));

const partialGraph = partialBboxFixture as ImportGraph;

function buildNodesFromGraph(graph: ImportGraph): ReactFlowNode[] {
  return graph.nodes.map((node) => ({
    id: node.id,
    type: "action" as const,
    position: {
      x: node.bbox?.x ?? 0,
      y: node.bbox?.y ?? 0,
    },
    width: node.bbox?.width ?? 200,
    height: node.bbox?.height ?? 80,
    data: { label: node.label, source: "ai-generated" as const },
  }));
}

function buildEdgesFromGraph(graph: ImportGraph): ReactFlowEdge[] {
  return graph.edges.map((e) => ({
    id: e.id,
    source: e.source,
    target: e.target,
    type: "smoothstep" as const,
    data: { source: "ai-generated" as const },
  }));
}

describe("resolveImportLayout", () => {
  it("BBOX_THRESHOLD é 0.8", () => {
    expect(BBOX_THRESHOLD).toBe(0.8);
  });

  it("coverage 80% (4/5) → hybrid; órfão não fica em (0,0)", () => {
    const nodes = buildNodesFromGraph(partialGraph);
    const edges = buildEdgesFromGraph(partialGraph);
    const result = resolveImportLayout(nodes, edges, partialGraph.nodes);

    expect(result.layoutSource).toBe("hybrid");
    expect(result.bboxCoverage).toBe(0.8);

    const pinned = result.nodes.find((n) => n.id === "n2");
    expect(pinned?.position).toEqual({ x: 200, y: 90 });

    const orphan = result.nodes.find((n) => n.id === "n5");
    expect(orphan?.position.x).toBeGreaterThan(0);
    expect(orphan?.position).not.toEqual({ x: 0, y: 0 });
  });

  it("coverage 60% (3/5) → dagre full", async () => {
    const { applyDagreLayout } = await import("@/lib/flowchart/layout-dagre");
    vi.mocked(applyDagreLayout).mockClear();

    const graphNodes: ImportNode[] = partialGraph.nodes.map((n, i) =>
      i < 3 ? n : { ...n, bbox: undefined }
    );
    const nodes = buildNodesFromGraph({ ...partialGraph, nodes: graphNodes });
    const edges = buildEdgesFromGraph(partialGraph);

    const result = resolveImportLayout(nodes, edges, graphNodes);

    expect(result.layoutSource).toBe("dagre");
    expect(result.bboxCoverage).toBe(0.6);
    expect(applyDagreLayout).toHaveBeenCalled();
  });

  it("coverage 100% → preserved; positions inalteradas", () => {
    const graphNodes: ImportNode[] = partialGraph.nodes.map((n) => ({
      ...n,
      bbox: n.bbox ?? { x: 10, y: 20, width: 100, height: 40 },
    }));
    const nodes = buildNodesFromGraph({ ...partialGraph, nodes: graphNodes });
    const edges = buildEdgesFromGraph(partialGraph);

    const result = resolveImportLayout(nodes, edges, graphNodes);

    expect(result.layoutSource).toBe("preserved");
    expect(result.bboxCoverage).toBe(1);
    expect(result.nodes.find((n) => n.id === "n2")?.position).toEqual({
      x: 200,
      y: 90,
    });
  });

  it("coverage 75% (3/4) → dagre", () => {
    const graphNodes: ImportNode[] = [
      { id: "a", label: "A", shape: "rectangle", bbox: { x: 0, y: 0, width: 100, height: 40 } },
      { id: "b", label: "B", shape: "rectangle", bbox: { x: 100, y: 0, width: 100, height: 40 } },
      { id: "c", label: "C", shape: "rectangle", bbox: { x: 200, y: 0, width: 100, height: 40 } },
      { id: "d", label: "D", shape: "rectangle" },
    ];
    const nodes = buildNodesFromGraph({ nodes: graphNodes, edges: [] });
    const result = resolveImportLayout(nodes, [], graphNodes);

    expect(result.bboxCoverage).toBe(0.75);
    expect(result.layoutSource).toBe("dagre");
  });

  it("híbrido com órfãos → warning contém 'sem posição'", () => {
    const nodes = buildNodesFromGraph(partialGraph);
    const edges = buildEdgesFromGraph(partialGraph);
    const result = resolveImportLayout(nodes, edges, partialGraph.nodes);

    expect(result.warnings.some((w) => /sem posição/i.test(w))).toBe(true);
  });

  it("forceDagre: true → dagre independente de cobertura", () => {
    const nodes = buildNodesFromGraph(partialGraph);
    const edges = buildEdgesFromGraph(partialGraph);
    const result = resolveImportLayout(nodes, edges, partialGraph.nodes, {
      forceDagre: true,
    });

    expect(result.layoutSource).toBe("dagre");
  });

  it("micro bbox (PDF vetorial) → dagre mesmo com 100% cobertura", async () => {
    const { applyDagreLayout } = await import("@/lib/flowchart/layout-dagre");
    vi.mocked(applyDagreLayout).mockClear();

    const graphNodes: ImportNode[] = [
      {
        id: "a",
        label: "Objetivo",
        shape: "rectangle",
        bbox: { x: 10, y: 20, width: 18, height: 6 },
      },
      {
        id: "b",
        label: "Prospecção",
        shape: "rectangle",
        bbox: { x: 40, y: 22, width: 16, height: 5 },
      },
      {
        id: "c",
        label: "Account Plan",
        shape: "rectangle",
        bbox: { x: 80, y: 21, width: 20, height: 6 },
      },
    ];
    const nodes = buildNodesFromGraph({ nodes: graphNodes, edges: [] });
    const result = resolveImportLayout(nodes, [], graphNodes);

    expect(result.layoutSource).toBe("dagre");
    expect(applyDagreLayout).toHaveBeenCalled();
    expect(result.warnings.some((w) => /faixas de texto/i.test(w))).toBe(true);
  });
});

describe("resolveImportNodeSize", () => {
  it("ignora bbox grande e retorna nodeSizeFallback(action) = 180×64", () => {
    const node: ImportNode = {
      id: "n1",
      label: "Ação",
      shape: "rectangle",
      bbox: { x: 0, y: 0, width: 200, height: 100 },
    };
    expect(resolveImportNodeSize(node, "action")).toEqual(
      nodeSizeFallback("action")
    );
    expect(resolveImportNodeSize(node, "action")).toEqual({
      width: 180,
      height: 64,
    });
  });

  it("sem bbox retorna nodeSizeFallback para cada FlowNodeType relevante", () => {
    const node: ImportNode = { id: "n1", label: "X", shape: "rectangle" };
    for (const type of ["action", "decision", "start", "end", "denseCard"] as const) {
      expect(resolveImportNodeSize(node, type)).toEqual(nodeSizeFallback(type));
    }
  });

  it("MICRO_BBOX_MAX_* e bboxesUnreliableForPreserve inalterados", () => {
    expect(MICRO_BBOX_MAX_WIDTH).toBe(48);
    expect(MICRO_BBOX_MAX_HEIGHT).toBe(20);
    const microNodes: ImportNode[] = [
      { id: "a", label: "A", shape: "rectangle", bbox: { x: 0, y: 0, width: 18, height: 6 } },
      { id: "b", label: "B", shape: "rectangle", bbox: { x: 10, y: 0, width: 16, height: 5 } },
    ];
    expect(bboxesUnreliableForPreserve(microNodes)).toBe(true);
  });
});
