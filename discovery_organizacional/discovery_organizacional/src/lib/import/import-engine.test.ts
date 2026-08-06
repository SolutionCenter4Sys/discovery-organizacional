import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ImportGraph } from "./types";

const extractGraphFromPdfMock = vi.fn();
const extractGraphFromImageMock = vi.fn();
const extractSvgGraphMock = vi.fn();
const validateTopologyMock = vi.fn();
const newAiRunMock = vi.fn();
const mermaidGeneratorMock = vi.fn();

vi.mock("./extractors/pdf-hybrid", () => ({
  extractGraphFromPdf: (...args: unknown[]) => extractGraphFromPdfMock(...args),
}));

vi.mock("./extractors/image-vision", () => ({
  extractGraphFromImage: (...args: unknown[]) =>
    extractGraphFromImageMock(...args),
}));

vi.mock("./extractors/svg-hybrid", () => ({
  extractSvgGraph: (...args: unknown[]) => extractSvgGraphMock(...args),
}));

vi.mock("@/lib/import/fidelity/validate-topology", () => ({
  validateTopology: (...args: unknown[]) => validateTopologyMock(...args),
}));

vi.mock("@/lib/agents/ai-run", () => ({
  newAiRun: (...args: unknown[]) => newAiRunMock(...args),
  DEFAULT_AI_MODEL: "gpt-4o",
}));

vi.mock("@/lib/agents/mermaid-generator", () => ({
  runMermaidGenerator: (...args: unknown[]) => mermaidGeneratorMock(...args),
}));

vi.mock("@/lib/flowchart/layout-dagre", () => ({
  applyDagreLayout: <T extends { position: { x: number; y: number } }>(
    nodes: T[]
  ) =>
    nodes.map((n, i) => ({
      ...n,
      position: { x: i * 200, y: 0 },
    })),
}));

import { runImport } from "./import-engine";

const fixturePath = join(__dirname, "__fixtures__", "sample-import-graph.json");
const sampleGraph = JSON.parse(
  readFileSync(fixturePath, "utf8")
) as ImportGraph;

function visualGraph(overrides?: Partial<ImportGraph>): ImportGraph {
  return {
    ...sampleGraph,
    method: "vision",
    warnings: ["Aviso de teste"],
    ...overrides,
  };
}

describe("runImport", () => {
  beforeEach(() => {
    extractGraphFromPdfMock.mockReset();
    extractGraphFromImageMock.mockReset();
    extractSvgGraphMock.mockReset();
    validateTopologyMock.mockReset();
    newAiRunMock.mockReset();
    mermaidGeneratorMock.mockReset();

    newAiRunMock.mockReturnValue({
      ai_run_id: "test-run",
      ai_model: "gpt-4o",
      started_at: new Date().toISOString(),
    });

    validateTopologyMock.mockReturnValue({ ok: true, errors: [], warnings: [] });
  });

  it("PDF: chama extractGraphFromPdf, validateTopology e retorna json visual", async () => {
    const graph = visualGraph({ method: "vision" });
    extractGraphFromPdfMock.mockResolvedValue({ ok: true, graph });

    const buffer = Buffer.from("%PDF");
    const result = await runImport({
      buffer,
      mimeType: "application/pdf",
      fileName: "fluxo.pdf",
    });

    expect(extractGraphFromPdfMock).toHaveBeenCalledTimes(1);
    expect(extractGraphFromPdfMock).toHaveBeenCalledWith(buffer, "fluxo.pdf");
    expect(validateTopologyMock).toHaveBeenCalledWith(graph);
    expect(mermaidGeneratorMock).not.toHaveBeenCalled();

    expect(result.ok).toBe(true);
    if (!result.ok || result.pipeline !== "visual") throw new Error("expected visual");
    expect(result.json.version).toBe(2);
    expect(result.json.nodes.length).toBeGreaterThan(0);
    expect(result.mermaid).toMatch(/^flowchart LR/);
    expect(result.importMeta).toMatchObject({
      method: "vision",
      fileName: "fluxo.pdf",
      mimeType: "application/pdf",
      ai_run_id: "test-run",
      layoutSource: expect.any(String),
      bboxCoverage: expect.any(Number),
    });
  });

  it("topologia com avisos BPM continua importação com warnings", async () => {
    const graph = visualGraph();
    extractGraphFromPdfMock.mockResolvedValue({ ok: true, graph });
    validateTopologyMock.mockReturnValue({
      ok: true,
      errors: [],
      warnings: [
        {
          code: "DECISION_WRONG_OUT_DEGREE",
          severity: "warning",
          message: "Decisão deve ter exatamente 2 saídas (encontrado 3)",
          nodeId: "d1",
        },
      ],
    });

    const result = await runImport({
      buffer: Buffer.from("%PDF"),
      mimeType: "application/pdf",
      fileName: "fluxo.pdf",
    });

    expect(result.ok).toBe(true);
    if (result.ok && result.pipeline === "visual") {
      expect(result.warnings).toContain(
        "Decisão deve ter exatamente 2 saídas (encontrado 3)"
      );
    }
    expect(mermaidGeneratorMock).not.toHaveBeenCalled();
  });

  it("extração falha retorna EXTRACTION_FAILED", async () => {
    extractGraphFromImageMock.mockResolvedValue({
      ok: false,
      error: "OPENAI_API_KEY não configurada",
    });

    const result = await runImport({
      buffer: Buffer.from("png"),
      mimeType: "image/png",
      fileName: "fluxo.png",
    });

    expect(extractGraphFromImageMock).toHaveBeenCalledTimes(1);
    expect(validateTopologyMock).not.toHaveBeenCalled();
    expect(result).toEqual({
      ok: false,
      code: "EXTRACTION_FAILED",
      error: "OPENAI_API_KEY não configurada",
      details: [],
    });
  });

  it("TXT Mermaid usa pipeline visual sem mermaid-generator", async () => {
    const mermaid = "flowchart LR\n  start((Início)) --> action[Validar pedido]\n  action --> end((Fim))";
    const result = await runImport({
      buffer: Buffer.from(mermaid),
      mimeType: "text/plain",
      fileName: "fluxo.txt",
      aiRunId: "mermaid-run",
    });

    expect(extractGraphFromPdfMock).not.toHaveBeenCalled();
    expect(validateTopologyMock).not.toHaveBeenCalled();
    expect(mermaidGeneratorMock).not.toHaveBeenCalled();

    expect(result.ok).toBe(true);
    if (!result.ok || result.pipeline !== "visual") throw new Error("expected visual");
    expect(result.importMeta.ai_run_id).toBe("mermaid-run");
    expect(result.json.nodes.length).toBeGreaterThan(0);
    expect(result.mermaid).toMatch(/^flowchart LR/);
  });

  it("TXT prosaico retorna pipeline semantic com extractedText", async () => {
    const prose = "O processo começa quando o analista recebe a solicitação.";
    const result = await runImport({
      buffer: Buffer.from(prose),
      mimeType: "text/plain",
      fileName: "descricao.txt",
    });

    expect(result).toEqual({
      ok: true,
      pipeline: "semantic",
      extractedText: prose,
    });
    expect(extractGraphFromPdfMock).not.toHaveBeenCalled();
    expect(mermaidGeneratorMock).not.toHaveBeenCalled();
  });

  it("propaga warnings do ImportGraph no resultado visual", async () => {
    const graph = visualGraph({ warnings: ["PDF multi-página: apenas página 1"] });
    extractGraphFromPdfMock.mockResolvedValue({ ok: true, graph });

    const result = await runImport({
      buffer: Buffer.from("%PDF"),
      mimeType: "application/pdf",
      fileName: "multi.pdf",
    });

    expect(result.ok).toBe(true);
    if (!result.ok || result.pipeline !== "visual") throw new Error("expected visual");
    expect(result.warnings).toContain("PDF multi-página: apenas página 1");
  });

  it("rejeita buffer vazio cedo", async () => {
    const result = await runImport({
      buffer: Buffer.alloc(0),
      mimeType: "application/pdf",
      fileName: "vazio.pdf",
    });

    expect(result).toEqual({
      ok: false,
      code: "EXTRACTION_FAILED",
      error: "Arquivo vazio.",
      details: [],
    });
    expect(extractGraphFromPdfMock).not.toHaveBeenCalled();
  });

  it("ENG-01: mesma entrada produz json e mermaid idênticos em chamadas repetidas", async () => {
    const graph = visualGraph();
    extractGraphFromPdfMock.mockResolvedValue({ ok: true, graph });

    const input = {
      buffer: Buffer.from("%PDF-same"),
      mimeType: "application/pdf",
      fileName: "paridade.pdf",
      aiRunId: "parity-run",
    };

    const result1 = await runImport(input);
    const result2 = await runImport(input);

    expect(result1.ok).toBe(true);
    expect(result2.ok).toBe(true);
    if (
      !result1.ok ||
      result1.pipeline !== "visual" ||
      !result2.ok ||
      result2.pipeline !== "visual"
    ) {
      throw new Error("expected visual parity");
    }

    expect(result1.json).toEqual(result2.json);
    expect(result1.mermaid).toEqual(result2.mermaid);
  });

  it("SVG chama extractSvgGraph no caminho visual", async () => {
    const graph = visualGraph({ method: "svg-parser" });
    extractSvgGraphMock.mockResolvedValue({ ok: true, graph });

    const result = await runImport({
      buffer: Buffer.from("<svg></svg>"),
      mimeType: "image/svg+xml",
      fileName: "fluxo.svg",
    });

    expect(extractSvgGraphMock).toHaveBeenCalledTimes(1);
    expect(result.ok).toBe(true);
    if (!result.ok || result.pipeline !== "visual") throw new Error("expected visual");
    expect(result.importMeta.method).toBe("svg-parser");
  });
});
