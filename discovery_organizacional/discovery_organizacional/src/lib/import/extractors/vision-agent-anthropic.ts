/**
 * Agente de visão via Anthropic Claude — JSON + validação Zod.
 */
import Anthropic from "@anthropic-ai/sdk";
import type { VisionGraphAgentOpts, VisionGraphAgentResult } from "./vision-agent";
import { VISION_MAX_TOKENS } from "./vision-agent";
import {
  parseVisionGraphJson,
  VISION_JSON_INSTRUCTION,
} from "./vision-json-parse";
import {
  buildVisionTokenUsage,
  type VisionTokenUsage,
} from "./vision-model";
import {
  VISION_SYSTEM_PROMPT,
  buildVisionUserPrompt,
  buildVisionTileUserPrompt,
} from "./vision-prompts";

declare global {
  var _anthropicClient: Anthropic | undefined;
}

export const ANTHROPIC_BENCHMARK_MODELS = [
  "claude-sonnet-4-6",
  "claude-haiku-4-5",
  "claude-opus-4-6",
] as const;

/** Preços Standard API USD / 1M tokens — docs.anthropic.com pricing (Jun 2026) */
export const ANTHROPIC_VISION_PRICING: Record<string, { inputPer1M: number; outputPer1M: number }> = {
  "claude-sonnet-4-6": { inputPer1M: 3, outputPer1M: 15 },
  "claude-haiku-4-5": { inputPer1M: 1, outputPer1M: 5 },
  "claude-haiku-4-5-20251001": { inputPer1M: 1, outputPer1M: 5 },
  "claude-opus-4-6": { inputPer1M: 5, outputPer1M: 25 },
  "claude-opus-4-8": { inputPer1M: 5, outputPer1M: 25 },
};

export function getAnthropicClient(): Anthropic {
  if (globalThis._anthropicClient) return globalThis._anthropicClient;
  const key = process.env.ANTHROPIC_API_KEY?.trim();
  if (!key) {
    throw new Error("ANTHROPIC_API_KEY não configurada");
  }
  globalThis._anthropicClient = new Anthropic({ apiKey: key });
  return globalThis._anthropicClient;
}

export function getAnthropicVisionModel(): string {
  const env = process.env.ANTHROPIC_VISION_MODEL?.trim();
  return env && env.length > 0 ? env : "claude-sonnet-4-6";
}

export function estimateAnthropicCostUsd(
  model: string,
  inputTokens: number,
  outputTokens: number
): number {
  const pricing =
    ANTHROPIC_VISION_PRICING[model] ??
    ANTHROPIC_VISION_PRICING["claude-sonnet-4-6"];
  return (
    (inputTokens * pricing.inputPer1M + outputTokens * pricing.outputPer1M) /
    1_000_000
  );
}

export function buildAnthropicVisionUsage(
  model: string,
  inputTokens: number,
  outputTokens: number,
  callCount = 1
): VisionTokenUsage {
  return {
    model,
    prompt_tokens: inputTokens,
    completion_tokens: outputTokens,
    total_tokens: inputTokens + outputTokens,
    estimated_cost_usd: estimateAnthropicCostUsd(model, inputTokens, outputTokens),
    call_count: callCount,
  };
}

function mediaTypeFromMime(mimeType: string): "image/png" | "image/jpeg" | "image/webp" | "image/gif" {
  if (mimeType === "image/jpeg" || mimeType === "image/jpg") return "image/jpeg";
  if (mimeType === "image/webp") return "image/webp";
  if (mimeType === "image/gif") return "image/gif";
  return "image/png";
}

export async function callAnthropicVisionGraphAgentOnce(
  opts: VisionGraphAgentOpts
): Promise<VisionGraphAgentResult> {
  const model = opts.model ?? getAnthropicVisionModel();
  const userText =
    opts.tileRegion !== undefined && opts.tileIndex !== undefined
      ? buildVisionTileUserPrompt(
          opts.fileName,
          opts.tileIndex,
          opts.tileRegion,
          opts.totalTiles ?? 1
        )
      : buildVisionUserPrompt(opts.fileName);

  const response = await getAnthropicClient().messages.stream({
    model,
    max_tokens: VISION_MAX_TOKENS,
    temperature: 0.1,
    system: `${VISION_SYSTEM_PROMPT}\n\n${VISION_JSON_INSTRUCTION}`,
    messages: [
      {
        role: "user",
        content: [
          {
            type: "image",
            source: {
              type: "base64",
              media_type: mediaTypeFromMime(opts.mimeType),
              data: opts.imageBuffer.toString("base64"),
            },
          },
          {
            type: "text",
            text: userText,
          },
        ],
      },
    ],
  }).finalMessage();

  const textBlock = response.content.find((b) => b.type === "text");
  if (!textBlock || textBlock.type !== "text") {
    throw new Error("Claude retornou resposta sem texto");
  }

  const graph = parseVisionGraphJson(textBlock.text);
  const inputTokens = response.usage.input_tokens;
  const outputTokens = response.usage.output_tokens;
  const usage = buildAnthropicVisionUsage(model, inputTokens, outputTokens);

  return {
    graph,
    usage,
    finish_reason: response.stop_reason,
  };
}
