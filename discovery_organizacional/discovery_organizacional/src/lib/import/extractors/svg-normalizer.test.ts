/**
 * Integração parser SVG → normalizer Fase 1 (success criterion ROADMAP #3).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { reactFlowToMermaid } from "@/lib/flowchart/reactflow-to-mermaid";
import type { ImportGraph } from "../types";
import { graphToReactFlow } from "../normalize/graph-to-reactflow";

vi.mock("cheerio", () => ({
  load: (wrapped: string) => {
    const inner = wrapped.replace(/^<div>/, "").replace(/<\/div>$/, "");
    const text = inner
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    return () => ({
      text: () => text,
    });
  },
}));

vi.mock("@/lib/flowchart/layout-dagre", () => ({
  applyDagreLayout: <T extends { position: { x: number; y: number } }>(
    nodes: T[]
  ) => nodes,
}));

vi.mock("./image-vision", () => ({
  extractGraphFromImage: vi.fn(),
}));

vi.mock("./svg-raster", () => ({
  rasterizeSvgToPng: vi.fn(async () => Buffer.from("png")),
}));

import { extractGraphFromImage } from "./image-vision";
import { extractSvgGraph } from "./svg-hybrid";
import { parseMiroSvg } from "./svg-parser";

const fixture = (name: string) =>
  readFileSync(join(__dirname, "../__fixtures__/svg", name));

describe("integração SVG → graphToReactFlow", () => {
  beforeEach(() => {
    vi.mocked(extractGraphFromImage).mockReset();
  });

  it("losango vira decision; rectangle permanece action", () => {
    const graph = parseMiroSvg(fixture("diagram-format-decision.svg"));
    expect(graph.method).toBe("svg-parser");

    const { json } = graphToReactFlow(graph);
    const decision = json.nodes.find((n) => n.type === "decision");
    expect(decision).toBeDefined();

    const rectangle = json.nodes.find(
      (n) => n.data.label === "Sim" || n.data.label === "Não"
    );
    expect(rectangle?.type).toBe("action");

    const mermaid = reactFlowToMermaid(json);
    expect(mermaid).toMatch(/^flowchart LR/);
  });

  it("fallback extractSvgGraph → graphToReactFlow converte grafo vision", async () => {
    const visionGraph: ImportGraph = {
      nodes: [
        { id: "v-rhombus", label: "Decisão?", shape: "rhombus" },
        { id: "v-rect", label: "Ação", shape: "rectangle" },
      ],
      edges: [{ id: "ve-1", source: "v-rhombus", target: "v-rect" }],
      method: "vision",
    };

    vi.mocked(extractGraphFromImage).mockResolvedValue({
      ok: true,
      graph: visionGraph,
    });

    const result = await extractSvgGraph(fixture("no-markers-decor.svg"));
    expect(result.ok).toBe(true);
    expect(result.graph?.method).toBe("vision");

    const { json } = graphToReactFlow(result.graph!);
    expect(json.nodes.some((n) => n.type === "decision")).toBe(true);
  });
});
