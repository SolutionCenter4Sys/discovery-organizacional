export type LlmProvider = "anthropic" | "openai";

export function isAnthropicModel(model: string): boolean {
  return model.trim().toLowerCase().startsWith("claude-");
}

export function isOpenAIModel(model: string): boolean {
  const m = model.trim().toLowerCase();
  return (
    m.startsWith("gpt-") ||
    m.startsWith("o1") ||
    m.startsWith("o3") ||
    m.startsWith("o4")
  );
}

/**
 * Garante que o modelo informado no .env corresponde ao provider ativo.
 * Evita enviar `gpt-4o` para a API Anthropic (404 not_found_error).
 */
export function resolveModelForProvider(
  provider: LlmProvider,
  envModel: string | undefined,
  defaults: { anthropic: string; openai: string }
): string {
  const trimmed = envModel?.trim();
  if (trimmed) {
    if (provider === "anthropic" && isAnthropicModel(trimmed)) {
      return trimmed;
    }
    if (provider === "openai" && isOpenAIModel(trimmed)) {
      return trimmed;
    }
    console.warn(
      `[llm] Modelo "${trimmed}" incompatível com provider "${provider}" — usando ${provider === "anthropic" ? defaults.anthropic : defaults.openai}`
    );
  }
  return provider === "anthropic" ? defaults.anthropic : defaults.openai;
}
