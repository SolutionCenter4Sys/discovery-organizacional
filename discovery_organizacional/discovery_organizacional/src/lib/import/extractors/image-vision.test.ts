import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import mockLlm from "../__fixtures__/vision-llm-response-mock.json";
import type { VisionGraphLlmOutput } from "./vision-schema";

const callVisionGraphAgentMock = vi.fn();
const prepareImageForVisionMock = vi.fn();

vi.mock("./vision-agent", () => ({
  callVisionGraphAgentOnce: (...args: unknown[]) => callVisionGraphAgentMock(...args),
  LengthFinishReasonError: class LengthFinishReasonError extends Error {
    constructor() {
      super("Could not parse response content as the length limit was reached");
      this.name = "LengthFinishReasonError";
    }
  },
  DENSE_DIAGRAM_ERROR:
    "Diagrama muito denso para extração em uma passagem — tente exportar em resolução menor ou dividir o fluxo em partes.",
}));

vi.mock("./prepare-image", () => ({
  prepareImageForVision: (...args: unknown[]) => prepareImageForVisionMock(...args),
}));

vi.mock("./image-tiling", () => ({
  splitImageIntoTiles: vi.fn(async (buffer: Buffer) => [
    { index: 0, buffer, mimeType: "image/png", region: { x: 0, y: 0, width: 100, height: 100 } },
    { index: 1, buffer, mimeType: "image/png", region: { x: 90, y: 0, width: 100, height: 100 } },
  ]),
}));

vi.mock("./merge-tile-graphs", () => ({
  mergeTileGraphs: vi.fn((results: { graph: unknown }[]) => results[0]?.graph),
}));

import { extractGraphFromImage, MAX_BUFFER_BYTES } from "./image-vision";
import { LengthFinishReasonError } from "./vision-agent";

const llmFixture = mockLlm as VisionGraphLlmOutput;
const sampleBuffer = Buffer.from("fake-png-bytes");

describe("extractGraphFromImage", () => {
  beforeEach(() => {
    vi.stubEnv("OPENAI_API_KEY", "test-key");
    callVisionGraphAgentMock.mockReset();
    prepareImageForVisionMock.mockReset();
    prepareImageForVisionMock.mockImplementation(async (buf: Buffer, mime: string) => ({
      buffer: buf,
      mimeType: mime,
    }));
    callVisionGraphAgentMock.mockResolvedValue({
      graph: llmFixture,
      usage: {
        model: "gpt-4o",
        prompt_tokens: 100,
        completion_tokens: 50,
        total_tokens: 150,
        estimated_cost_usd: 0.01,
        call_count: 1,
      },
      finish_reason: "stop",
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("retorna ok true com graph.method vision via mock LLM", async () => {
    const result = await extractGraphFromImage(sampleBuffer, "image/png", "fluxo.png");
    expect(result.ok).toBe(true);
    expect(result.graph?.method).toBe("vision");
    expect(result.graph?.nodes.length).toBeGreaterThan(0);
  });

  it("nós no graph têm shape mas não propriedade type", async () => {
    const result = await extractGraphFromImage(sampleBuffer, "image/png");
    expect(result.ok).toBe(true);
    const node = result.graph!.nodes[0];
    expect(node).toHaveProperty("shape");
    expect(node).not.toHaveProperty("type");
  });

  it("propaga warning EXT-05 para nó com label vazio no mock LLM", async () => {
    const result = await extractGraphFromImage(sampleBuffer, "image/jpeg");
    expect(result.ok).toBe(true);
    expect(result.graph?.warnings).toContain(
      "Nó n-sticky: label não identificado na imagem"
    );
  });

  it("chama prepareImageForVision e callVisionGraphAgentOnce no pipeline", async () => {
    await extractGraphFromImage(sampleBuffer, "image/png", "test.png");
    expect(prepareImageForVisionMock).toHaveBeenCalledWith(sampleBuffer, "image/png");
    expect(callVisionGraphAgentMock).toHaveBeenCalledWith(
      expect.objectContaining({
        imageBuffer: sampleBuffer,
        mimeType: "image/png",
        fileName: "test.png",
      })
    );
  });

  it("retorna ok false quando OPENAI_API_KEY ausente", async () => {
    vi.stubEnv("OPENAI_API_KEY", "");
    const result = await extractGraphFromImage(sampleBuffer, "image/png");
    expect(result.ok).toBe(false);
    expect(result.error).toContain("OPENAI_API_KEY não configurada");
    expect(callVisionGraphAgentMock).not.toHaveBeenCalled();
  });

  it("rejeita image/gif antes de chamar agente", async () => {
    const result = await extractGraphFromImage(sampleBuffer, "image/gif");
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/não suportado|GIF/i);
    expect(callVisionGraphAgentMock).not.toHaveBeenCalled();
    expect(prepareImageForVisionMock).not.toHaveBeenCalled();
  });

  it("rejeita buffer acima de 20MB com erro pt-BR", async () => {
    const oversized = Buffer.alloc(MAX_BUFFER_BYTES + 1);
    const result = await extractGraphFromImage(oversized, "image/png");
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/20\s*MB|20MB/i);
    expect(callVisionGraphAgentMock).not.toHaveBeenCalled();
  });

  it("retorna ok false quando callVisionGraphAgentOnce lança", async () => {
    callVisionGraphAgentMock.mockRejectedValue(new Error("Falha na API OpenAI"));
    const result = await extractGraphFromImage(sampleBuffer, "image/webp");
    expect(result.ok).toBe(false);
    expect(result.error).toBe("Falha na API OpenAI");
  });

  it("usa fallback por tiles quando LengthFinishReasonError na passagem única", async () => {
    const visionResult = {
      graph: llmFixture,
      usage: {
        model: "gpt-4o",
        prompt_tokens: 100,
        completion_tokens: 50,
        total_tokens: 150,
        estimated_cost_usd: 0.01,
        call_count: 1,
      },
      finish_reason: "stop" as const,
    };
    callVisionGraphAgentMock
      .mockRejectedValueOnce(new LengthFinishReasonError())
      .mockResolvedValueOnce(visionResult)
      .mockResolvedValueOnce(visionResult);

    const result = await extractGraphFromImage(sampleBuffer, "image/png", "denso.png");
    expect(result.ok).toBe(true);
    expect(callVisionGraphAgentMock).toHaveBeenCalledTimes(3);
  });

  it("rejeita buffer vazio", async () => {
    const result = await extractGraphFromImage(Buffer.alloc(0), "image/png");
    expect(result.ok).toBe(false);
    expect(result.error).toContain("vazio");
  });
});
