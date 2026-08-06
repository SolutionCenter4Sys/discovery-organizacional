import { beforeEach, describe, expect, it, vi } from "vitest";
import mockFixture from "../__fixtures__/vision-llm-response-mock.json";

const parseMock = vi.fn();

vi.mock("openai/helpers/zod", () => ({
  zodResponseFormat: (_schema: unknown, name: string) => ({
    type: "json_schema",
    json_schema: { name, strict: true, schema: {} },
  }),
}));

vi.mock("@/lib/agents/openai-client", () => ({
  getOpenAI: () => ({
    chat: {
      completions: {
        parse: parseMock,
      },
    },
  }),
  AGENT_MODEL: "gpt-4o",
}));

vi.mock("./vision-model", () => ({
  getVisionModel: () => "gpt-4o",
  isReasoningVisionModel: (model: string) => /^(o\d|o3|o4)/i.test(model),
  buildVisionTokenUsage: (model: string, usage: { prompt_tokens?: number; completion_tokens?: number }) => ({
    model,
    prompt_tokens: usage.prompt_tokens ?? 0,
    completion_tokens: usage.completion_tokens ?? 0,
    total_tokens: (usage.prompt_tokens ?? 0) + (usage.completion_tokens ?? 0),
    estimated_cost_usd: 0.01,
    call_count: 1,
  }),
}));

import { callVisionGraphAgent } from "./vision-agent";
import { getVisionModel } from "./vision-model";

describe("callVisionGraphAgent", () => {
  beforeEach(() => {
    parseMock.mockReset();
  });

  it("retorna VisionGraphLlmOutput quando parse succeeds", async () => {
    parseMock.mockResolvedValue({
      choices: [{ message: { parsed: mockFixture, refusal: null }, finish_reason: "stop" }],
      usage: { prompt_tokens: 100, completion_tokens: 50, total_tokens: 150 },
    });

    const result = await callVisionGraphAgent({
      imageBuffer: Buffer.from("fake-png"),
      mimeType: "image/png",
      fileName: "fluxo.png",
    });

    expect(result.graph).toEqual(mockFixture);
    expect(result.graph.nodes.length).toBeGreaterThanOrEqual(4);
    expect(result.usage.total_tokens).toBe(150);
  });

  it("usa chat.completions.parse com getVisionModel e vision_import_graph", async () => {
    parseMock.mockResolvedValue({
      choices: [{ message: { parsed: mockFixture, refusal: null }, finish_reason: "stop" }],
      usage: { prompt_tokens: 100, completion_tokens: 50, total_tokens: 150 },
    });

    await callVisionGraphAgent({
      imageBuffer: Buffer.from("fake-png"),
      mimeType: "image/png",
    });

    expect(parseMock).toHaveBeenCalledTimes(1);
    const callArgs = parseMock.mock.calls[0][0];
    expect(callArgs.model).toBe(getVisionModel());
    expect(callArgs.temperature).toBe(0.1);
    expect(callArgs.max_tokens).toBe(16384);
    expect(callArgs.response_format?.json_schema?.name).toBe("vision_import_graph");
    const userContent = callArgs.messages[1].content;
    const imagePart = userContent.find((p: { type: string }) => p.type === "image_url");
    expect(imagePart.image_url.detail).toBe("high");
  });

  it("usa max_completion_tokens para modelos o-series", async () => {
    parseMock.mockResolvedValue({
      choices: [{ message: { parsed: mockFixture, refusal: null }, finish_reason: "stop" }],
      usage: { prompt_tokens: 100, completion_tokens: 50, total_tokens: 150 },
    });

    await callVisionGraphAgent({
      imageBuffer: Buffer.from("fake-png"),
      mimeType: "image/png",
      model: "o4-mini",
    });

    const callArgs = parseMock.mock.calls[0][0];
    expect(callArgs.model).toBe("o4-mini");
    expect(callArgs.max_completion_tokens).toBe(16384);
    expect(callArgs.max_tokens).toBeUndefined();
    expect(callArgs.temperature).toBeUndefined();
  });

  it("lança erro quando message.refusal está definido", async () => {
    parseMock.mockResolvedValue({
      choices: [{ message: { parsed: null, refusal: "conteúdo sensível" } }],
    });

    await expect(
      callVisionGraphAgent({
        imageBuffer: Buffer.from("fake-png"),
        mimeType: "image/png",
      })
    ).rejects.toThrow("Modelo recusou a extração:");
  });

  it("lança erro quando parsed é null", async () => {
    parseMock.mockResolvedValue({
      choices: [{ message: { parsed: null, refusal: null } }],
    });

    await expect(
      callVisionGraphAgent({
        imageBuffer: Buffer.from("fake-png"),
        mimeType: "image/png",
      })
    ).rejects.toThrow("Agente de visão retornou resposta vazia ou inválida");
  });
});
