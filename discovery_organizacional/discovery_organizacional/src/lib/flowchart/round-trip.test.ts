/**
 * Round-trip Vitest (D-03): reactFlowToMermaid ↔ mermaidToReactFlow.
 *
 * Campos intencionalmente não assertados (lossy no round-trip):
 * - position (x/y) — re-layout via dagre em mermaidToReactFlow
 * - edge.id — regenerado como e-{idx}-{from}-{to}
 * - ai_run_id / ai_model — não serializados no Mermaid
 * - parentNode, area_id, lane nodes — lanes omitidas no export Mermaid
 * - data.source por nó — Mermaid não codifica atribuição; mermaidToReactFlow
 *   aplica defaultSource uniformemente (valores human/ai-generated do fixture
 *   não sobrevivem individualmente)
 */
import { describe, expect, it, vi } from "vitest";
import sampleFixture from "./__fixtures__/sample-reactflow.json";
import { reactFlowToMermaid } from "./reactflow-to-mermaid";
import type { ReactFlowJson } from "@/types";

vi.mock("./layout-dagre", () => ({
  applyDagreLayout: <T extends { position: { x: number; y: number } }>(
    nodes: T[]
  ) => nodes,
}));

import { mermaidToReactFlow } from "./mermaid-to-reactflow";

const fixture = sampleFixture as ReactFlowJson;

describe("round-trip reactFlowToMermaid → mermaidToReactFlow", () => {
  it("preserva contagem de nós e edges", () => {
    const mermaid = reactFlowToMermaid(fixture);
    expect(mermaid).toMatch(/^flowchart LR/);

    const { json } = mermaidToReactFlow(mermaid, {
      defaultSource: "ai-generated",
    });

    expect(json.nodes.length).toBe(fixture.nodes.length);
    expect(json.edges.length).toBe(fixture.edges.length);
  });

  it("preserva data.source via defaultSource após round-trip", () => {
    const mermaid = reactFlowToMermaid(fixture);
    const { json } = mermaidToReactFlow(mermaid, {
      defaultSource: "ai-generated",
    });

    const fixtureWithSource = fixture.nodes.filter((n) => n.data.source);
    expect(fixtureWithSource.length).toBeGreaterThan(0);

    for (const original of fixtureWithSource) {
      const roundTripped = json.nodes.find((n) => n.id === original.id);
      expect(roundTripped).toBeDefined();
      // Per-node source values are lossy in Mermaid; defaultSource is applied.
      expect(roundTripped!.data.source).toBe("ai-generated");
    }
  });
});
