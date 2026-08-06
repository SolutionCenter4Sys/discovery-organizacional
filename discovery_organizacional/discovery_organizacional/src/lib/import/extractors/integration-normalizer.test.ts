/**
 * Teste de integração extrator vision → normalizer Fase 1 (downstream GRPH-02).
 *
 * Pipeline: VisionGraphLlmOutput → llmOutputToImportGraph → graphToReactFlow → ReactFlowJson.
 * Sem rotas API, pool ou chamadas OpenAI.
 */
import { describe, expect, it, vi } from "vitest";
import { reactFlowToMermaid } from "@/lib/flowchart/reactflow-to-mermaid";
import mockLlmFixture from "../__fixtures__/vision-llm-response-mock.json";
import { graphToReactFlow } from "../normalize/graph-to-reactflow";
import type { VisionGraphLlmOutput } from "./vision-schema";
import { llmOutputToImportGraph } from "./post-process";

vi.mock("@/lib/flowchart/layout-dagre", () => ({
  applyDagreLayout: <T extends { position: { x: number; y: number } }>(
    nodes: T[]
  ) => nodes,
}));

const mockLlm = mockLlmFixture as VisionGraphLlmOutput;

describe("integração vision → graphToReactFlow", () => {
  it("pipeline llmOutputToImportGraph → graphToReactFlow classifica shapes geometry-first", () => {
    const graph = llmOutputToImportGraph(mockLlm);
    expect(graph.method).toBe("vision");

    const { json, warnings } = graphToReactFlow(graph);

    const rhombus = json.nodes.find((n) => n.data.label === "Aprovado?");
    expect(rhombus?.type).toBe("decision");

    const rectangle = json.nodes.find((n) => n.id === "n-rect");
    expect(rectangle?.type).toBe("action");
    expect(rectangle?.data.label).toBe("Validar solicitação");

    const start = json.nodes.find((n) => n.id === "n-start");
    expect(start?.type).toBe("start");

    expect(
      warnings.some((w) =>
        /Nó n-sticky: label não identificado na imagem/.test(w)
      )
    ).toBe(true);

    const mermaid = reactFlowToMermaid(json);
    expect(mermaid).toMatch(/^flowchart LR/);
    expect(mermaid).toMatch(/\{Aprovado\?\}/);
    expect(mermaid).not.toMatch(/\{Validar solicitação\?\}/);
  });
});
