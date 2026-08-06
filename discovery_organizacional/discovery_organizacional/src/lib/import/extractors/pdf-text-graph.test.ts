import { describe, expect, it } from "vitest";
import type { PdfPageContext } from "./pdf-page-context";
import { clusterTextRuns, buildImportGraphFromPdfSpans } from "./pdf-text-graph";
import type { PdfPyMuPdfSpansResult } from "./pdf-pymupdf-spans";

const viewport = { width: 568, height: 182 };

function mockCtx(lines: PdfPageContext["lines"] = []): PdfPageContext {
  return {
    viewport,
    shapes: [],
    lines,
    texts: [],
  };
}

describe("clusterTextRuns", () => {
  it("agrupa linhas do mesmo card sem fundir cards distantes", () => {
    const runs = [
      { str: "No Go", x: 119, y: 66, width: 40, height: 8 },
      { str: "Cliente deve estar", x: 200, y: 70, width: 80, height: 8 },
      { str: "cadastrado na UN2", x: 200, y: 78, width: 90, height: 8 },
    ];
    const clusters = clusterTextRuns(runs);
    expect(clusters.length).toBe(2);
    const labels = clusters.map((c) => c.map((t) => t.str).join(" "));
    expect(labels).toContain("No Go");
    expect(labels.some((l) => l.includes("cadastrado"))).toBe(true);
  });
});

describe("buildImportGraphFromPdfSpans", () => {
  it("produz nós com labels de spans Miro e infere rhombus para No Go", () => {
    const pymupdf: PdfPyMuPdfSpansResult = {
      ok: true,
      pageCount: 1,
      page: { width: 792, height: 612 },
      spanCount: 5,
      spans: [
        { x: 119, y: 66, x1: 160, y1: 74, text: "No Go" },
        { x: 200, y: 70, x1: 320, y1: 78, text: "Cliente deve estar" },
        { x: 200, y: 78, x1: 330, y1: 86, text: "cadastrado na UN2" },
        { x: 8, y: 42, x1: 120, y1: 50, text: "Prospecção e proposta" },
        { x: 525, y: 17, x1: 600, y1: 25, text: "Documento Interno" },
      ],
    };

    const graph = buildImportGraphFromPdfSpans(pymupdf, mockCtx());
    const noGo = graph.nodes.find((n) => n.label === "No Go");
    expect(noGo).toBeDefined();
    expect(noGo?.shape).toBe("rhombus");
    expect(graph.nodes.some((n) => n.label.includes("cadastrado"))).toBe(true);
    expect(graph.nodes.some((n) => n.label === "Documento Interno")).toBe(false);
    expect(graph.method).toBe("pdf-text");
  });
});
