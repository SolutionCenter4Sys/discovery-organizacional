import { describe, expect, it } from "vitest";
import { mergeTileGraphs } from "./merge-tile-graphs";
import type { VisionGraphLlmOutput } from "./vision-schema";

describe("mergeTileGraphs", () => {
  it("retorna grafo único quando há um tile", () => {
    const graph: VisionGraphLlmOutput = {
      nodes: [
        {
          id: "n1",
          label: "Início",
          shape: "ellipse",
          bbox: { x: 10, y: 20, width: 80, height: 40 },
        },
      ],
      edges: [],
    };

    const merged = mergeTileGraphs([
      {
        tileIndex: 0,
        graph,
        region: { x: 0, y: 0, width: 500, height: 300 },
      },
    ]);

    expect(merged.nodes).toHaveLength(1);
    expect(merged.nodes[0]?.bbox).toEqual({ x: 10, y: 20, width: 80, height: 40 });
  });

  it("deduplica nós com mesmo label na zona de overlap", () => {
    const tile0: VisionGraphLlmOutput = {
      nodes: [
        {
          id: "t0_n1",
          label: "Validar",
          shape: "rectangle",
          bbox: { x: 1900, y: 100, width: 120, height: 60 },
        },
      ],
      edges: [{ id: "e1", source: "t0_n1", target: "t0_n2", label: null, style: "solid" }],
    };

    const tile1: VisionGraphLlmOutput = {
      nodes: [
        {
          id: "t1_n1",
          label: "Validar",
          shape: "rectangle",
          bbox: { x: 30, y: 100, width: 120, height: 60 },
        },
        {
          id: "t1_n2",
          label: "Fim",
          shape: "ellipse",
          bbox: { x: 300, y: 100, width: 80, height: 40 },
        },
      ],
      edges: [],
    };

    const merged = mergeTileGraphs([
      {
        tileIndex: 0,
        graph: tile0,
        region: { x: 0, y: 0, width: 2048, height: 2048 },
      },
      {
        tileIndex: 1,
        graph: tile1,
        region: { x: 1843, y: 0, width: 2048, height: 2048 },
      },
    ]);

    expect(merged.nodes).toHaveLength(2);
    const labels = merged.nodes.map((n) => n.label).sort();
    expect(labels).toEqual(["Fim", "Validar"]);
  });

  it("remapeia arestas após deduplicação", () => {
    const merged = mergeTileGraphs([
      {
        tileIndex: 0,
        graph: {
          nodes: [
            {
              id: "a",
              label: "A",
              shape: "rectangle",
              bbox: { x: 10, y: 10, width: 50, height: 30 },
            },
          ],
          edges: [{ id: "e1", source: "a", target: "b", label: null, style: "solid" }],
        },
        region: { x: 0, y: 0, width: 100, height: 100 },
      },
      {
        tileIndex: 1,
        graph: {
          nodes: [
            {
              id: "b",
              label: "B",
              shape: "rectangle",
              bbox: { x: 20, y: 10, width: 50, height: 30 },
            },
          ],
          edges: [],
        },
        region: { x: 80, y: 0, width: 100, height: 100 },
      },
    ]);

    expect(merged.edges).toHaveLength(1);
    expect(merged.edges[0]?.source).toBe("a");
    expect(merged.edges[0]?.target).toBe("b");
  });
});
