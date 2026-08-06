import { describe, expect, it, vi } from "vitest";
import sampleFixture from "../__fixtures__/sample-import-graph.json";
import { nodeSizeFallback } from "@/lib/flowchart/node-size-fallback";
import partialBboxFixture from "../__fixtures__/partial-bbox-graph.json";
import gatewayLabelsFixture from "../__fixtures__/gateway-labels.json";
import type { ImportGraph } from "../types";
import { graphToReactFlow } from "./graph-to-reactflow";

vi.mock("@/lib/flowchart/layout-dagre", () => ({
  applyDagreLayout: vi.fn(
    <T extends { position: { x: number; y: number } }>(nodes: T[]) =>
      nodes.map((n, i) => ({
        ...n,
        position: { x: i * 200, y: 0 },
      }))
  ),
}));

const fixture = sampleFixture as ImportGraph;
const partialGraph = partialBboxFixture as ImportGraph;
const gatewayLabels = gatewayLabelsFixture as {
  zeroLabels: ImportGraph;
  oneLabel: ImportGraph;
  twoLabels: ImportGraph;
};

describe("graphToReactFlow", () => {
  it("retorna NormalizationResult shape com version 2", () => {
    const { json, warnings } = graphToReactFlow(fixture);
    expect(Array.isArray(warnings)).toBe(true);
    expect(json.version).toBe(2);
    expect(json.nodes.length).toBe(fixture.nodes.length);
    expect(json.edges.length).toBe(fixture.edges.length);
  });

  it("retângulo com ? no label permanece action (geometry-first)", () => {
    const { json } = graphToReactFlow(fixture);
    const rect = json.nodes.find((n) => n.id === "n-rect");
    expect(rect?.type).toBe("action");
    expect(rect?.data.label).toBe("Aprovado?");
  });

  it("losango vira decision", () => {
    const { json } = graphToReactFlow(fixture);
    const rhombus = json.nodes.find((n) => n.id === "n-rhombus");
    expect(rhombus?.type).toBe("decision");
  });

  it("edge dashed vira kind exception, animated e smoothstep", () => {
    const { json } = graphToReactFlow(fixture);
    const dashed = json.edges.find((e) => e.id === "e-rhombus-end");
    expect(dashed?.type).toBe("smoothstep");
    expect(dashed?.animated).toBe(true);
    expect(dashed?.data.kind).toBe("exception");
    expect(dashed?.label).toBe("Sim");
  });

  it("atribui handles LR (right→left) após layout dagre", () => {
    const graph: ImportGraph = {
      nodes: [
        { id: "a", label: "Account Plan", shape: "ellipse" },
        { id: "b", label: "Qualificação", shape: "diamond" },
      ],
      edges: [{ id: "e1", source: "a", target: "b" }],
    };
    const { json } = graphToReactFlow(graph);
    expect(json.edges[0]?.sourceHandle).toBe("right-s");
    expect(json.edges[0]?.targetHandle).toBe("left-t");
  });

  it("preserva bbox quando applyAutoLayout false", () => {
    const graph: ImportGraph = {
      nodes: [
        {
          id: "n1",
          label: "Ação",
          shape: "rectangle",
          bbox: { x: 100, y: 50, width: 180, height: 60 },
        },
      ],
      edges: [],
    };
    const { json } = graphToReactFlow(graph, { applyAutoLayout: false });
    expect(json.nodes[0].position).toEqual({ x: 100, y: 50 });
    const actionSize = nodeSizeFallback("action");
    expect(json.nodes[0].width).toBe(actionSize.width);
    expect(json.nodes[0].height).toBe(actionSize.height);
  });

  it("subtrai frameOrigin do bbox", () => {
    const graph: ImportGraph = {
      nodes: [
        {
          id: "n1",
          label: "Ação",
          shape: "rectangle",
          bbox: { x: 300, y: 200, width: 100, height: 40 },
        },
      ],
      edges: [],
    };
    const { json } = graphToReactFlow(graph, {
      applyAutoLayout: false,
      frameOrigin: { x: 100, y: 50 },
    });
    expect(json.nodes[0].position).toEqual({ x: 200, y: 150 });
  });

  it("grafo vazio emite warning pt-BR e json válido", () => {
    const { json, warnings } = graphToReactFlow({ nodes: [], edges: [] });
    expect(json).toEqual({ version: 2, nodes: [], edges: [] });
    expect(warnings.some((w) => /grafo vazio/i.test(w))).toBe(true);
  });

  it("cria placeholder para aresta órfã e preserva edge (NOR-02)", () => {
    const graph: ImportGraph = {
      nodes: [{ id: "a", label: "A", shape: "rectangle" }],
      edges: [{ id: "orphan", source: "missing", target: "a" }],
    };
    const { json, warnings } = graphToReactFlow(graph);
    expect(json.edges).toHaveLength(1);
    expect(json.nodes.some((n) => n.id === "missing")).toBe(true);
    expect(warnings.some((w) => /placeholder.*missing/i.test(w))).toBe(true);
  });

  it("propaga ai_run_id e ai_model em FlowNodeData", () => {
    const { json } = graphToReactFlow(fixture, {
      aiRunId: "run-123",
      aiModel: "gpt-4o",
    });
    for (const node of json.nodes) {
      expect(node.data.source).toBe("ai-generated");
      expect(node.data.ai_run_id).toBe("run-123");
      expect(node.data.ai_model).toBe("gpt-4o");
    }
  });

  it("propaga ai_run_id em FlowEdgeData quando aiRunId nas options", () => {
    const graph: ImportGraph = {
      nodes: [
        { id: "a", label: "A", shape: "rectangle" },
        { id: "b", label: "B", shape: "rectangle" },
      ],
      edges: [{ id: "e-ab", source: "a", target: "b" }],
    };
    const { json } = graphToReactFlow(graph, { aiRunId: "run-abc" });
    expect(json.edges).toHaveLength(1);
    expect(json.edges[0].data.source).toBe("ai-generated");
    expect(json.edges[0].data.ai_run_id).toBe("run-abc");
  });

  it("não inventa ai_run_id nas edges sem aiRunId nas options", () => {
    const graph: ImportGraph = {
      nodes: [
        { id: "a", label: "A", shape: "rectangle" },
        { id: "b", label: "B", shape: "rectangle" },
      ],
      edges: [{ id: "e-ab", source: "a", target: "b" }],
    };
    const { json } = graphToReactFlow(graph);
    expect(json.edges[0].data.source).toBe("ai-generated");
    expect(json.edges[0].data.ai_run_id).toBeUndefined();
  });

  it("default applyAutoLayout true — dagre mesmo quando nós têm bbox", async () => {
    const { applyDagreLayout } = await import("@/lib/flowchart/layout-dagre");
    vi.mocked(applyDagreLayout).mockClear();

    const graph: ImportGraph = {
      nodes: [
        {
          id: "n1",
          label: "A",
          shape: "rectangle",
          bbox: { x: 0, y: 0, width: 100, height: 40 },
        },
      ],
      edges: [],
    };
    graphToReactFlow(graph);
    expect(applyDagreLayout).toHaveBeenCalled();
  });

  it("aplica dagre quando sem bbox e applyAutoLayout não forçado", () => {
    const graph: ImportGraph = {
      nodes: [{ id: "n1", label: "A", shape: "rectangle" }],
      edges: [],
    };
    const { json } = graphToReactFlow(graph);
    expect(json.nodes[0].position).toEqual({ x: 0, y: 0 });
  });

  it("partial-bbox com preserve: pinned preserva bbox; órfão não em (0,0)", () => {
    const { json, warnings } = graphToReactFlow(partialGraph, {
      applyAutoLayout: false,
    });
    const pinned = json.nodes.find((n) => n.id === "n2");
    expect(pinned?.position).toEqual({ x: 200, y: 90 });
    const actionSize = nodeSizeFallback("action");
    expect(pinned?.width).toBe(actionSize.width);
    expect(pinned?.height).toBe(actionSize.height);

    const orphan = json.nodes.find((n) => n.id === "n5");
    expect(orphan?.position.x).toBeGreaterThan(0);
    expect(warnings.some((w) => /sem posição/i.test(w))).toBe(true);
  });

  it("coverage < 80% chama dagre no grafo inteiro", async () => {
    const { applyDagreLayout } = await import("@/lib/flowchart/layout-dagre");
    vi.mocked(applyDagreLayout).mockClear();

    const graph: ImportGraph = {
      nodes: [
        { id: "a", label: "A", shape: "rectangle", bbox: { x: 0, y: 0, width: 100, height: 40 } },
        { id: "b", label: "B", shape: "rectangle" },
        { id: "c", label: "C", shape: "rectangle" },
        { id: "d", label: "D", shape: "rectangle" },
      ],
      edges: [],
    };
    graphToReactFlow(graph);
    expect(applyDagreLayout).toHaveBeenCalled();
  });

  it("applyAutoLayout: true força dagre mesmo com 100% bbox", async () => {
    const { applyDagreLayout } = await import("@/lib/flowchart/layout-dagre");
    vi.mocked(applyDagreLayout).mockClear();

    const graph: ImportGraph = {
      nodes: [
        {
          id: "n1",
          label: "A",
          shape: "rectangle",
          bbox: { x: 100, y: 50, width: 180, height: 60 },
        },
      ],
      edges: [],
    };
    graphToReactFlow(graph, { applyAutoLayout: true });
    expect(applyDagreLayout).toHaveBeenCalled();
  });

  it("grafo 100% bbox com preserve → layoutSource preserved, bboxCoverage 1", () => {
    const graph: ImportGraph = {
      nodes: [
        {
          id: "n1",
          label: "A",
          shape: "rectangle",
          bbox: { x: 10, y: 20, width: 100, height: 40 },
        },
      ],
      edges: [],
    };
    const result = graphToReactFlow(graph, { applyAutoLayout: false });
    expect(result.layoutSource).toBe("preserved");
    expect(result.bboxCoverage).toBe(1);
  });

  it("partial-bbox com preserve → layoutSource hybrid", () => {
    const result = graphToReactFlow(partialGraph, { applyAutoLayout: false });
    expect(result.layoutSource).toBe("hybrid");
    expect(result.bboxCoverage).toBe(0.8);
  });

  it("sem bbox → layoutSource dagre, bboxCoverage 0", () => {
    const graph: ImportGraph = {
      nodes: [{ id: "n1", label: "A", shape: "rectangle" }],
      edges: [],
    };
    const result = graphToReactFlow(graph);
    expect(result.layoutSource).toBe("dagre");
    expect(result.bboxCoverage).toBe(0);
  });

  it("gateway twoLabels: edges com label Sim/Não", () => {
    const { json } = graphToReactFlow(gatewayLabels.twoLabels);
    const gwEdges = json.edges.filter((e) => e.source === "gw");
    expect(gwEdges).toHaveLength(2);
    const labels = gwEdges.map((e) => e.label).sort();
    expect(labels).toEqual(["Não", "Sim"]);
  });

  it("gateway zeroLabels: labels undefined + warning sem label de ramo", () => {
    const { json, warnings } = graphToReactFlow(gatewayLabels.zeroLabels);
    const gwEdges = json.edges.filter((e) => e.source === "gw");
    expect(gwEdges.every((e) => e.label === undefined)).toBe(true);
    expect(warnings.some((w) => /sem label de ramo/i.test(w))).toBe(true);
  });

  it("emite markerEnd e version 2 nas edges importadas", () => {
    const { json } = graphToReactFlow(fixture);
    expect(json.version).toBe(2);
    expect(json.edges.length).toBeGreaterThan(0);
    for (const edge of json.edges) {
      expect(edge.markerEnd).toBe("arrowclosed");
    }
  });

  it("gateway oneLabel: uma aresta com label, outra vazia + warning", () => {
    const { json, warnings } = graphToReactFlow(gatewayLabels.oneLabel);
    const gwEdges = json.edges.filter((e) => e.source === "gw");
    const labeled = gwEdges.filter((e) => e.label);
    const unlabeled = gwEdges.filter((e) => !e.label);
    expect(labeled).toHaveLength(1);
    expect(labeled[0].label).toBe("Sim");
    expect(unlabeled).toHaveLength(1);
    expect(warnings.some((w) => /e3.*sem label de ramo/i.test(w))).toBe(true);
  });

  it("graphToReactFlow retorna annotations resolvidas quando input tem annotations", () => {
    const graph: ImportGraph = {
      nodes: [
        {
          id: "n1",
          label: "Card",
          shape: "rectangle",
          bbox: { x: 0, y: 0, width: 100, height: 50 },
        },
      ],
      edges: [],
      annotations: [
        {
          text: "Bullet",
          kind: "contextual",
          bbox: { x: 5, y: 5, width: 90, height: 40 },
        },
      ],
    };
    const result = graphToReactFlow(graph, { applyAutoLayout: false });
    expect(result.annotations).toBeDefined();
    expect(result.annotations?.[0].attachToNodeId).toBe("n1");
  });
});
