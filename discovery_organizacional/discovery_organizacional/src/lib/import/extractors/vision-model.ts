/**
 * Modelo e custo da extração visual — separado de AGENT_MODEL (agentes de texto).
 */
export interface VisionModelPricing {
  inputPer1M: number;
  outputPer1M: number;
}

/** Preços Standard API (USD / 1M tokens) — developers.openai.com/api/docs/pricing */
export const VISION_MODEL_PRICING: Record<string, VisionModelPricing> = {
  "gpt-4o": { inputPer1M: 2.5, outputPer1M: 10 },
  "gpt-4o-mini": { inputPer1M: 0.15, outputPer1M: 0.6 },
  "gpt-4.1": { inputPer1M: 2, outputPer1M: 8 },
  "gpt-4.1-mini": { inputPer1M: 0.4, outputPer1M: 1.6 },
  "o4-mini": { inputPer1M: 1.1, outputPer1M: 4.4 },
  "o3": { inputPer1M: 2, outputPer1M: 8 },
};

export const DEFAULT_VISION_MODEL = "gpt-4.1-mini";

/** Modelos multimodais candidatos a benchmark de importação visual. */
export const VISION_BENCHMARK_MODELS = [
  "gpt-4o",
  "gpt-4o-mini",
  "gpt-4.1-mini",
  "o4-mini",
] as const;

export interface VisionTokenUsage {
  model: string;
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  estimated_cost_usd: number;
  /** Chamadas de visão nesta extração (1 = página inteira; >1 = recortes/tiling). */
  call_count?: number;
}

export function getVisionModel(): string {
  const env = process.env.OPENAI_VISION_MODEL?.trim();
  return env && env.length > 0 ? env : DEFAULT_VISION_MODEL;
}

/** Modelos o-series e gpt-5+ exigem max_completion_tokens e não aceitam temperature customizada. */
export function isReasoningVisionModel(model: string): boolean {
  return /^(o\d|o3|o4)/i.test(model) || /^gpt-5/i.test(model) || /codex/i.test(model);
}

export function estimateVisionCostUsd(
  model: string,
  promptTokens: number,
  completionTokens: number
): number {
  const pricing =
    VISION_MODEL_PRICING[model] ??
    VISION_MODEL_PRICING[DEFAULT_VISION_MODEL];
  return (
    (promptTokens * pricing.inputPer1M + completionTokens * pricing.outputPer1M) /
    1_000_000
  );
}

export function buildVisionTokenUsage(
  model: string,
  usage: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number },
  callCount = 1
): VisionTokenUsage {
  const prompt_tokens = usage.prompt_tokens ?? 0;
  const completion_tokens = usage.completion_tokens ?? 0;
  const total_tokens =
    usage.total_tokens ?? prompt_tokens + completion_tokens;
  return {
    model,
    prompt_tokens,
    completion_tokens,
    total_tokens,
    estimated_cost_usd: estimateVisionCostUsd(
      model,
      prompt_tokens,
      completion_tokens
    ),
    call_count: callCount,
  };
}

export function mergeVisionUsages(usages: VisionTokenUsage[]): VisionTokenUsage {
  if (usages.length === 0) {
    return {
      model: getVisionModel(),
      prompt_tokens: 0,
      completion_tokens: 0,
      total_tokens: 0,
      estimated_cost_usd: 0,
      call_count: 0,
    };
  }
  const model = usages[0].model;
  const prompt_tokens = usages.reduce((s, u) => s + u.prompt_tokens, 0);
  const completion_tokens = usages.reduce((s, u) => s + u.completion_tokens, 0);
  return {
    model,
    prompt_tokens,
    completion_tokens,
    total_tokens: prompt_tokens + completion_tokens,
    estimated_cost_usd: usages.reduce((s, u) => s + u.estimated_cost_usd, 0),
    call_count: usages.reduce((s, u) => s + (u.call_count ?? 1), 0),
  };
}
