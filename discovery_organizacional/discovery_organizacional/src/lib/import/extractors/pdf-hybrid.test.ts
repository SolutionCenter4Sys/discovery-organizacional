import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ImportGraph } from "../types";

const extractPdfVectorGraphMock = vi.fn();
const extractGraphFromPdfVisionMock = vi.fn();
const extractGraphFromPdfFusionMock = vi.fn();
const loadPdfPageContextMock = vi.fn();
const extractPdfSpansWithPyMuPDFMock = vi.fn();

vi.mock("./pdf-fusion", () => ({
  extractGraphFromPdfFusion: (...args: unknown[]) =>
    extractGraphFromPdfFusionMock(...args),
}));

vi.mock("./pdf-vector", () => ({
  extractPdfVectorGraph: (...args: unknown[]) => extractPdfVectorGraphMock(...args),
}));

vi.mock("./pdf-vision", () => ({
  extractGraphFromPdfVision: (...args: unknown[]) =>
    extractGraphFromPdfVisionMock(...args),
  MAX_BUFFER_BYTES: 20 * 1024 * 1024,
}));

vi.mock("./pdf-pymupdf-spans", () => ({
  extractPdfSpansWithPyMuPDF: (...args: unknown[]) =>
    extractPdfSpansWithPyMuPDFMock(...args),
  isPyMuPdfAvailable: (r: { ok?: boolean; spans?: unknown[] } | null) =>
    Boolean(r?.ok && r.spans?.length),
}));

vi.mock("./pdf-page-context", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./pdf-page-context")>();
  return {
    ...actual,
    loadPdfPageContext: (...args: unknown[]) => loadPdfPageContextMock(...args),
  };
});

import { extractGraphFromPdf, PDF_FUSION_FALLBACK_WARNING } from "./pdf-hybrid";

const highConfidenceVector = (): ImportGraph => ({
  nodes: [
    { id: "a", label: "A", shape: "rectangle", bbox: { x: 0, y: 0, width: 10, height: 10 } },
    { id: "b", label: "B", shape: "rectangle", bbox: { x: 20, y: 0, width: 10, height: 10 } },
    { id: "c", label: "C", shape: "rectangle", bbox: { x: 40, y: 0, width: 10, height: 10 } },
    { id: "d", label: "D", shape: "rectangle", bbox: { x: 60, y: 0, width: 10, height: 10 } },
    { id: "e", label: "E", shape: "rectangle", bbox: { x: 80, y: 0, width: 10, height: 10 } },
  ],
  edges: [
    { id: "e1", source: "a", target: "b" },
    { id: "e2", source: "b", target: "c" },
    { id: "e3", source: "c", target: "d" },
    { id: "e4", source: "d", target: "e" },
    { id: "e5", source: "a", target: "c" },
  ],
  method: "pdf-vector",
});

const ORIGINAL_KEY = process.env.OPENAI_API_KEY;

describe("extractGraphFromPdf (pdf-hybrid)", () => {
  beforeEach(() => {
    extractPdfVectorGraphMock.mockReset();
    extractGraphFromPdfVisionMock.mockReset();
    extractGraphFromPdfFusionMock.mockReset();
    extractPdfSpansWithPyMuPDFMock.mockReset();
    loadPdfPageContextMock.mockReset();
    loadPdfPageContextMock.mockResolvedValue({
      texts: [],
      lines: [],
      shapes: [],
      viewport: { width: 500, height: 200 },
    });
    extractPdfSpansWithPyMuPDFMock.mockResolvedValue(null);
  });

  afterEach(() => {
    if (ORIGINAL_KEY === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = ORIGINAL_KEY;
  });

  it("usa fusão como caminho primário quando OPENAI_API_KEY está presente", async () => {
    process.env.OPENAI_API_KEY = "sk-test";
    extractGraphFromPdfFusionMock.mockResolvedValue({
      ok: true,
      graph: {
        nodes: [{ id: "n1", label: "Início", shape: "ellipse" }],
        edges: [],
        method: "pdf-fusion",
        warnings: [],
      },
    });

    const result = await extractGraphFromPdf(Buffer.from("%PDF"), "f.pdf");
    expect(result.ok).toBe(true);
    expect(result.graph?.method).toBe("pdf-fusion");
    expect(extractPdfVectorGraphMock).not.toHaveBeenCalled();
  });

  it("cai no parser offline quando a fusão falha (com OpenAI)", async () => {
    process.env.OPENAI_API_KEY = "sk-test";
    extractGraphFromPdfFusionMock.mockResolvedValue({ ok: false, error: "vision off" });
    extractPdfVectorGraphMock.mockResolvedValue({
      ok: true,
      graph: highConfidenceVector(),
      context: {
        texts: Array.from({ length: 20 }, (_, i) => ({ str: `Nó ${i}` })),
        lines: Array.from({ length: 10 }, () => ({ from: { x: 0, y: 0 }, to: { x: 10, y: 0 } })),
        shapes: [],
        viewport: { width: 500, height: 200 },
      },
    });

    const result = await extractGraphFromPdf(Buffer.from("%PDF"), "f.pdf");
    expect(result.ok).toBe(true);
    expect(result.graph?.method).toBe("pdf-vector");
    expect(result.graph?.warnings).toContain(PDF_FUSION_FALLBACK_WARNING);
  });

  it("usa parser vetorial offline quando não há OpenAI", async () => {
    delete process.env.OPENAI_API_KEY;
    extractPdfVectorGraphMock.mockResolvedValue({
      ok: true,
      graph: highConfidenceVector(),
      context: {
        texts: Array.from({ length: 20 }, (_, i) => ({ str: `Nó ${i}` })),
        lines: Array.from({ length: 10 }, () => ({ from: { x: 0, y: 0 }, to: { x: 10, y: 0 } })),
        shapes: [],
        viewport: { width: 500, height: 200 },
      },
    });

    const result = await extractGraphFromPdf(Buffer.from("%PDF"), "f.pdf");
    expect(result.ok).toBe(true);
    expect(result.graph?.method).toBe("pdf-vector");
    expect(extractGraphFromPdfFusionMock).not.toHaveBeenCalled();
  });
});
