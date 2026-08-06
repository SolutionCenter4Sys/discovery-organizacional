import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ImportGraph } from "../types";

const rasterizePdfFirstPageMock = vi.fn();
const extractGraphFromImageMock = vi.fn();

const MAX_BUFFER_BYTES = 20 * 1024 * 1024;

vi.mock("./pdf-raster", () => ({
  rasterizePdfFirstPage: (...args: unknown[]) => rasterizePdfFirstPageMock(...args),
}));

vi.mock("./image-vision", () => ({
  extractGraphFromImage: (...args: unknown[]) => extractGraphFromImageMock(...args),
  MAX_BUFFER_BYTES: 20 * 1024 * 1024,
}));

import { extractGraphFromPdfVision } from "./pdf-vision";

const samplePdfBuffer = Buffer.from("fake-pdf");
const samplePng = Buffer.from("fake-png");

function visionGraph(overrides?: Partial<ImportGraph>): ImportGraph {
  return {
    nodes: [{ id: "n1", label: "Início", shape: "ellipse" }],
    edges: [],
    method: "vision",
    warnings: [],
    ...overrides,
  };
}

describe("extractGraphFromPdfVision", () => {
  beforeEach(() => {
    rasterizePdfFirstPageMock.mockReset();
    extractGraphFromImageMock.mockReset();
    rasterizePdfFirstPageMock.mockResolvedValue({
      png: samplePng,
      pageCount: 3,
    });
    extractGraphFromImageMock.mockResolvedValue({
      ok: true,
      graph: visionGraph(),
    });
  });

  it("retorna ok true com graph.method vision via pipeline raster + imagem", async () => {
    const result = await extractGraphFromPdfVision(samplePdfBuffer, "fluxo.pdf");

    expect(result.ok).toBe(true);
    expect(result.graph?.method).toBe("vision");
    expect(rasterizePdfFirstPageMock).toHaveBeenCalledWith(samplePdfBuffer);
    expect(extractGraphFromImageMock).toHaveBeenCalledWith(
      samplePng,
      "image/png",
      "fluxo.pdf"
    );
  });

  it("adiciona warning D-09 quando PDF tem mais de uma página", async () => {
    const result = await extractGraphFromPdfVision(samplePdfBuffer);

    expect(result.ok).toBe(true);
    expect(result.graph?.warnings).toContain(
      "PDF com 3 páginas: apenas a página 1 foi processada; páginas extras foram ignoradas."
    );
  });

  it("não adiciona warning multi-página quando pageCount é 1", async () => {
    rasterizePdfFirstPageMock.mockResolvedValue({
      png: samplePng,
      pageCount: 1,
    });

    const result = await extractGraphFromPdfVision(samplePdfBuffer);

    expect(result.ok).toBe(true);
    expect(result.graph?.warnings ?? []).not.toContain(
      expect.stringMatching(/apenas a página 1 foi processada/)
    );
  });

  it("rejeita buffer acima de 20MB sem chamar raster", async () => {
    const oversized = Buffer.alloc(MAX_BUFFER_BYTES + 1);
    const result = await extractGraphFromPdfVision(oversized);

    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/20\s*MB|20MB/i);
    expect(rasterizePdfFirstPageMock).not.toHaveBeenCalled();
    expect(extractGraphFromImageMock).not.toHaveBeenCalled();
  });

  it("rejeita buffer vazio", async () => {
    const result = await extractGraphFromPdfVision(Buffer.alloc(0));

    expect(result.ok).toBe(false);
    expect(result.error).toContain("vazio");
    expect(rasterizePdfFirstPageMock).not.toHaveBeenCalled();
  });

  it("retorna ok false quando rasterizePdfFirstPage lança", async () => {
    rasterizePdfFirstPageMock.mockRejectedValue(new Error("PDF corrompido"));

    const result = await extractGraphFromPdfVision(samplePdfBuffer);

    expect(result.ok).toBe(false);
    expect(result.error).toBe("PDF corrompido");
    expect(extractGraphFromImageMock).not.toHaveBeenCalled();
  });

  it("não importa pdf-parse nem extractPdfText", () => {
    const src = readFileSync(join(__dirname, "pdf-vision.ts"), "utf-8");
    expect(src).not.toMatch(/import\s+.*pdf-parse/);
    expect(src).not.toMatch(/require\s*\(\s*["']pdf-parse["']\s*\)/);
    expect(src).not.toMatch(/import\s+.*extractPdfText/);
  });
});
