/** Configuração de modelos para o motor de transcrição → fluxograma. */

import { resolveModelForProvider } from "@/lib/llm/resolve-model-for-provider";

export const OPENAI_BENCHMARK_MODELS = [
  "gpt-4o",
  "gpt-4o-mini",
] as const;

export const ANTHROPIC_BENCHMARK_MODELS = [
  "claude-opus-4-6",
  "claude-sonnet-4-6",
  "claude-haiku-4-5",
] as const;

export type TranscriptFlowProvider = "anthropic" | "openai";

export function getTranscriptExtractorProvider(): TranscriptFlowProvider {
  const p = process.env.TRANSCRIPT_EXTRACTOR_PROVIDER?.trim().toLowerCase();
  if (p === "openai") return "openai";
  if (process.env.ANTHROPIC_API_KEY?.trim()) return "anthropic";
  return "openai";
}

export function getTranscriptExtractorModel(): string {
  const provider = getTranscriptExtractorProvider();
  return resolveModelForProvider(provider, process.env.TRANSCRIPT_EXTRACTOR_MODEL, {
    anthropic: "claude-opus-4-6",
    openai: "gpt-4o",
  });
}

export function getTranscriptMergeModel(): string {
  const provider = getTranscriptExtractorProvider();
  return resolveModelForProvider(provider, process.env.TRANSCRIPT_MERGE_MODEL, {
    anthropic: "claude-sonnet-4-6",
    openai: "gpt-4o-mini",
  });
}

/** Chars por chunk em reuniões longas (map-reduce sequencial). */
export function getTranscriptChunkSize(): number {
  const n = Number.parseInt(process.env.TRANSCRIPT_CHUNK_SIZE ?? "12000", 10);
  return Number.isFinite(n) && n > 1000 ? n : 12000;
}

export function getTranscriptCharLimit(): number {
  const n = Number.parseInt(process.env.TRANSCRIPT_CHAR_LIMIT ?? "40000", 10);
  return Number.isFinite(n) && n > 5000 ? n : 40000;
}

/** Preços USD / 1M tokens (referência Jun 2026). */
export const MODEL_PRICING: Record<
  string,
  { inputPer1M: number; outputPer1M: number; provider: TranscriptFlowProvider }
> = {
  "gpt-4o": { inputPer1M: 2.5, outputPer1M: 10, provider: "openai" },
  "gpt-4o-mini": { inputPer1M: 0.15, outputPer1M: 0.6, provider: "openai" },
  "claude-opus-4-6": { inputPer1M: 5, outputPer1M: 25, provider: "anthropic" },
  "claude-sonnet-4-6": { inputPer1M: 3, outputPer1M: 15, provider: "anthropic" },
  "claude-haiku-4-5": { inputPer1M: 1, outputPer1M: 5, provider: "anthropic" },
};

export function estimateModelCostUsd(
  model: string,
  inputTokens: number,
  outputTokens: number
): number {
  const p =
    MODEL_PRICING[model] ??
    MODEL_PRICING["gpt-4o"];
  return (
    (inputTokens * p.inputPer1M + outputTokens * p.outputPer1M) / 1_000_000
  );
}
