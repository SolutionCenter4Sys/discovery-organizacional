import Anthropic from "@anthropic-ai/sdk";
import { getAnthropicClient } from "@/lib/import/extractors/vision-agent-anthropic";

export interface AnthropicJsonCallOptions {
  systemPrompt: string;
  userPrompt: string;
  model?: string;
  temperature?: number;
  maxTokens?: number;
}

export interface AnthropicJsonCallResult<T> {
  data: T;
  model: string;
  inputTokens: number;
  outputTokens: number;
}

function extractJsonObject(text: string): string {
  const trimmed = text.trim();
  const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fence) return fence[1].trim();

  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start >= 0 && end > start) {
    return trimmed.slice(start, end + 1);
  }
  return trimmed;
}

export async function callAnthropicJsonAgent<T>(
  opts: AnthropicJsonCallOptions
): Promise<AnthropicJsonCallResult<T>> {
  const client = getAnthropicClient();
  const model = opts.model ?? "claude-opus-4-6";

  const response = await client.messages.create({
    model,
    max_tokens: opts.maxTokens ?? 8192,
    temperature: opts.temperature ?? 0.1,
    system: opts.systemPrompt,
    messages: [{ role: "user", content: opts.userPrompt }],
  });

  const textBlock = response.content.find((b) => b.type === "text");
  const raw = textBlock?.type === "text" ? textBlock.text : "";
  if (!raw.trim()) {
    throw new Error("Resposta vazia do Anthropic");
  }

  let parsed: T;
  try {
    parsed = JSON.parse(extractJsonObject(raw)) as T;
  } catch {
    throw new Error(`JSON inválido do Anthropic: ${raw.slice(0, 200)}`);
  }

  return {
    data: parsed,
    model,
    inputTokens: response.usage.input_tokens,
    outputTokens: response.usage.output_tokens,
  };
}
