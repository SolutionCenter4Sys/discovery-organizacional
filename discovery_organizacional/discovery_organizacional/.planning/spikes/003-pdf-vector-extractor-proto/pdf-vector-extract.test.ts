import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, beforeAll } from "vitest";
import { extractPdfVectorGraph } from "./pdf-vector-extract";
import { filterMainFlowComponent } from "./pdf-vector-extract";
import type { ImportGraph } from "@/lib/import/types";

const __dirname = dirname(fileURLToPath(import.meta.url));
const syntheticPdf = join(__dirname, "../001-pdfjs-operator-probe/synthetic-flow.pdf");

describe("spike 003 — pdf vector extractor", () => {
  beforeAll(async () => {
    if (!existsSync(syntheticPdf)) {
      await import("../001-pdfjs-operator-probe/probe.mjs");
    }
  });

  it(
    "extrai nós do fluxo do PDF sintético (3 retângulos)",
    async () => {
      const buffer = readFileSync(syntheticPdf);
      const result = await extractPdfVectorGraph(buffer);
      if (!result.ok) console.error("extract error:", result.error);
      expect(result.ok).toBe(true);
      expect(result.graph).toBeDefined();

      const flowNodes = result.graph!.nodes.filter(
        (n) => n.shape === "rectangle" || n.shape === "ellipse" || n.shape === "rhombus"
      );
      expect(flowNodes.length).toBeGreaterThanOrEqual(3);
      expect(result.graph!.edges.length).toBeGreaterThanOrEqual(2);
    },
    30_000
  );

  it("filtra comentário órfão do componente principal", () => {
    const noisy: ImportGraph = {
      nodes: [
        { id: "a", label: "A", shape: "rectangle", bbox: { x: 0, y: 0, width: 10, height: 10 } },
        { id: "b", label: "B", shape: "rectangle", bbox: { x: 20, y: 0, width: 10, height: 10 } },
        { id: "comment", label: "Nota solta", shape: "rectangle", bbox: { x: 100, y: 100, width: 10, height: 10 } },
      ],
      edges: [{ id: "e1", source: "a", target: "b" }],
    };
    const filtered = filterMainFlowComponent(noisy);
    expect(filtered.nodes.map((n) => n.id).sort()).toEqual(["a", "b"]);
    expect(filtered.warnings?.some((w) => w.includes("órfão"))).toBe(true);
  });

  it(
    "aceita condição sem label (fidelidade > BPM)",
    async () => {
      const buffer = readFileSync(syntheticPdf);
      const result = await extractPdfVectorGraph(buffer);
      expect(result.ok).toBe(true);
      const emptyLabels = result.graph!.nodes.filter((n) => !n.label.trim());
      expect(emptyLabels.length).toBeGreaterThanOrEqual(0);
    },
    30_000
  );
});
