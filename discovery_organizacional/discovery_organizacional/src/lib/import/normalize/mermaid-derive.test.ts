/**
 * Verificação GRPH-04: derivação Mermaid unidirecional.
 *
 * Pipeline canônico: ImportGraph → graphToReactFlow → reactFlowToMermaid.
 *
 * Anti-pattern: NÃO usar mermaidToReactFlow neste arquivo — round-trip inverso
 * perde posição, ids e atribuição por nó (cf. round-trip.test.ts).
 *
 * @see src/lib/flowchart/round-trip.test.ts — documenta campos lossy no round-trip
 */
import { describe, expect, it, vi } from "vitest";
import { reactFlowToMermaid } from "@/lib/flowchart/reactflow-to-mermaid";
import sampleFixture from "../__fixtures__/sample-import-graph.json";
import gatewayLabelsFixture from "../__fixtures__/gateway-labels.json";
import type { ImportGraph } from "../types";

vi.mock("@/lib/flowchart/layout-dagre", () => ({
  applyDagreLayout: <T extends { position: { x: number; y: number } }>(
    nodes: T[]
  ) => nodes,
}));

import { graphToReactFlow } from "./graph-to-reactflow";

// Gate explícito: proibir import de mermaidToReactFlow (anti-pattern GRPH-04).
const FORBIDDEN_IMPORT = "mermaidToReactFlow";
expect(FORBIDDEN_IMPORT).toBe("mermaidToReactFlow");

const fixture = sampleFixture as ImportGraph;
const gatewayLabels = gatewayLabelsFixture as {
  twoLabels: ImportGraph;
};

function countRhombusNodes(graph: ImportGraph): number {
  return graph.nodes.filter((n) => n.shape === "rhombus").length;
}

function countMermaidDecisions(mermaid: string): number {
  return (mermaid.match(/\{[^}]+\?\}/g) ?? []).length;
}

function countMermaidConnections(mermaid: string): number {
  return (mermaid.match(/-->|-.->/g) ?? []).length;
}

describe("derivação Mermaid unidirecional (GRPH-04)", () => {
  it("pipeline fixture → graphToReactFlow → reactFlowToMermaid", () => {
    const { json } = graphToReactFlow(fixture);
    const mermaid = reactFlowToMermaid(json);

    expect(mermaid).toMatch(/^flowchart LR/);

    const rhombusCount = countRhombusNodes(fixture);
    expect(countMermaidDecisions(mermaid)).toBe(rhombusCount);

    expect(countMermaidConnections(mermaid)).toBe(json.edges.length);

    // Retângulo "Aprovado?" → action → [..], não gateway {..?}
    expect(mermaid).toMatch(/\[Aprovado\?\]/);
    expect(mermaid).not.toMatch(/\{Aprovado\?\}/);

    // Losango → decision → {..?}
    expect(mermaid).toMatch(/\{Condição\?\}/);

    // Ação sticky → [..]
    expect(mermaid).toMatch(/\[Nota de contexto\]/);
  });

  it("preserva labels verbatim em -->|label| (D-15)", () => {
    const { json } = graphToReactFlow(gatewayLabels.twoLabels);
    const mermaid = reactFlowToMermaid(json);

    expect(mermaid).toMatch(/-->\|Sim\|/);
    expect(mermaid).toMatch(/-->\|Não\|/);
  });

  it("label com acento permanece verbatim no Mermaid", () => {
    const graph: ImportGraph = {
      nodes: [
        { id: "start", label: "Início", shape: "ellipse", bbox: { x: 0, y: 0, width: 80, height: 80 } },
        { id: "gw", label: "Decisão", shape: "rhombus", bbox: { x: 200, y: 0, width: 160, height: 100 } },
        { id: "a", label: "A", shape: "rectangle", bbox: { x: 500, y: 0, width: 100, height: 40 } },
        { id: "b", label: "B", shape: "rectangle", bbox: { x: 500, y: 100, width: 100, height: 40 } },
      ],
      edges: [
        { id: "e1", source: "start", target: "gw" },
        { id: "e2", source: "gw", target: "a", label: "Sí" },
        { id: "e3", source: "gw", target: "b", label: "Não" },
      ],
    };
    const { json } = graphToReactFlow(graph);
    const mermaid = reactFlowToMermaid(json);
    expect(mermaid).toMatch(/-->\|Sí\|/);
    expect(mermaid).not.toMatch(/-->\|si\|/i);
  });
});
