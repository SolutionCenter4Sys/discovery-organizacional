import { resolveModelForProvider } from "@/lib/llm/resolve-model-for-provider";

export type DocumentAnalysisProvider = "openai" | "anthropic";

export function getDocumentAnalysisProvider(): DocumentAnalysisProvider {
  const env = process.env.DOCUMENT_ANALYSIS_PROVIDER?.trim().toLowerCase();
  if (env === "anthropic" && process.env.ANTHROPIC_API_KEY?.trim()) {
    return "anthropic";
  }
  if (env === "openai" && process.env.OPENAI_API_KEY?.trim()) {
    return "openai";
  }
  // Sem OpenAI mas com Anthropic → usa Anthropic
  if (!process.env.OPENAI_API_KEY?.trim() && process.env.ANTHROPIC_API_KEY?.trim()) {
    return "anthropic";
  }
  return "openai";
}

export function getDocumentAnalysisModel(): string {
  const provider = getDocumentAnalysisProvider();
  return resolveModelForProvider(provider, process.env.DOCUMENT_ANALYSIS_MODEL, {
    anthropic: "claude-sonnet-4-6",
    openai: "gpt-4o",
  });
}

export function isOpenAIQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes("429") ||
    msg.toLowerCase().includes("quota") ||
    msg.toLowerCase().includes("exceeded your current")
  );
}
