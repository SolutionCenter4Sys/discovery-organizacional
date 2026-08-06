import { describe, expect, it } from "vitest";
import reference from "../__fixtures__/003-negocios-1-reference-labels.json";
import { scoreExtraction } from "./score-extraction";
import type { ImportGraph } from "../types";

describe("scoreExtraction", () => {
  it("pontua alto quando labels de referência estão presentes", () => {
    const graph: ImportGraph = {
      nodes: reference.mustIncludeLabels.map((label, i) => ({
        id: `n${i}`,
        label,
        shape: label === "No Go" ? "ellipse" : "rectangle",
      })),
      edges: Array.from({ length: reference.expectedEdgeCount }, (_, i) => ({
        id: `e${i}`,
        source: `n${i}`,
        target: `n${i + 1}`,
      })),
    };
    graph.nodes.push({ id: "gw1", label: "", shape: "rhombus" });
    graph.nodes.push({ id: "gw2", label: "", shape: "rhombus" });

    const score = scoreExtraction(graph, reference);
    expect(score.labelRecall).toBeGreaterThan(0.9);
    expect(score.total).toBeGreaterThan(0.85);
    expect(score.forbiddenHits).toHaveLength(0);
  });

  it("penaliza nó fantasma de instrução interna", () => {
    const graph: ImportGraph = {
      nodes: [
        {
          id: "bad",
          label: "Cliente deve ser cadastrado na URG Central",
          shape: "ellipse",
        },
        { id: "n1", label: "Oportunidade", shape: "ellipse" },
      ],
      edges: [{ id: "e1", source: "bad", target: "n1" }],
    };
    const score = scoreExtraction(graph, reference);
    expect(score.forbiddenHits.length).toBeGreaterThan(0);
    expect(score.total).toBeLessThan(0.5);
  });
});
