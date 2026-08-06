import { describe, expect, it, vi } from "vitest";
import gatewayMultiFixture from "../__fixtures__/gateway-multi.json";
import type { ImportGraph } from "../types";
import type { FlowNodeType, ReactFlowEdge } from "@/types";
import {
  appendBranchLabelWarnings,
  normalizeBranchLabel,
} from "./branch-label";
import { graphToReactFlow } from "./graph-to-reactflow";

vi.mock("@/lib/flowchart/layout-dagre", () => ({
  applyDagreLayout: vi.fn(
    <T extends { position: { x: number; y: number } }>(nodes: T[]) => nodes
  ),
}));

describe("normalizeBranchLabel", () => {
  it("trim e collapse whitespace preservando acentos", () => {
    expect(normalizeBranchLabel("  Sí  ")).toBe("Sí");
    expect(normalizeBranchLabel("  Sim  Não  ")).toBe("Sim Não");
  });

  it("preserva case — não lowercase", () => {
    expect(normalizeBranchLabel("SIM")).toBe("SIM");
  });

  it("retorna undefined para vazio", () => {
    expect(normalizeBranchLabel("   ")).toBeUndefined();
    expect(normalizeBranchLabel(null)).toBeUndefined();
  });
});

describe("appendBranchLabelWarnings", () => {
  const typeByNodeId = new Map<string, FlowNodeType>([
    ["gw", "decision"],
    ["a", "action"],
  ]);

  function edge(id: string, source: string, target: string, label?: string): ReactFlowEdge {
    return {
      id,
      source,
      target,
      type: "smoothstep",
      label,
      data: { source: "ai-generated", label },
    };
  }

  it("gateway com 2 saídas sem label → warning 'sem label de ramo'", () => {
    const edges = [
      edge("e1", "gw", "a"),
      edge("e2", "gw", "b"),
    ];
    const warnings = appendBranchLabelWarnings(typeByNodeId, edges);
    expect(warnings.some((w) => /sem label de ramo/i.test(w))).toBe(true);
    expect(warnings).toHaveLength(1);
  });

  it("gateway com 1 label → warning por aresta ausente", () => {
    const edges = [
      edge("e1", "gw", "a", "Sim"),
      edge("e2", "gw", "b"),
    ];
    const warnings = appendBranchLabelWarnings(typeByNodeId, edges);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toMatch(/e2/);
  });

  it("gateway com Sim e Não → zero warnings", () => {
    const edges = [
      edge("e1", "gw", "a", "Sim"),
      edge("e2", "gw", "b", "Não"),
    ];
    const warnings = appendBranchLabelWarnings(typeByNodeId, edges);
    expect(warnings).toHaveLength(0);
  });

  it("gateway com 2 saídas sem label usa contagem dinâmica na mensagem", () => {
    const edges = [
      edge("e1", "gw", "a"),
      edge("e2", "gw", "b"),
    ];
    const warnings = appendBranchLabelWarnings(typeByNodeId, edges);
    expect(warnings[0]).toMatch(/com 2 saídas sem label de ramo capturado na fonte/);
  });
});

describe("appendBranchLabelWarnings — gateway multi-saída (NOR-03)", () => {
  const gatewayMulti = gatewayMultiFixture as {
    threeLabeled: ImportGraph;
    oneUnlabeled: ImportGraph;
    allUnlabeled: ImportGraph;
  };

  it("decision com 3 saídas rotuladas → zero warnings", () => {
    const { json, warnings } = graphToReactFlow(gatewayMulti.threeLabeled, {
      applyAutoLayout: false,
    });
    const gwEdges = json.edges.filter((e) => e.source === "gw");
    expect(gwEdges).toHaveLength(3);
    expect(
      warnings.filter((w) => /sem label de ramo/i.test(w)).length
    ).toBe(0);
  });

  it("decision com 3 saídas e 1 sem label → warning por aresta específica", () => {
    const { warnings } = graphToReactFlow(gatewayMulti.oneUnlabeled, {
      applyAutoLayout: false,
    });
    expect(warnings.some((w) => /e3.*sem label de ramo/i.test(w))).toBe(true);
    expect(warnings.some((w) => /com 2 saídas/.test(w))).toBe(false);
  });

  it("decision com 3 saídas todas sem label → warning agregado com contagem", () => {
    const { warnings } = graphToReactFlow(gatewayMulti.allUnlabeled, {
      applyAutoLayout: false,
    });
    expect(warnings.some((w) => /3 saídas sem label/i.test(w))).toBe(true);
  });
});
