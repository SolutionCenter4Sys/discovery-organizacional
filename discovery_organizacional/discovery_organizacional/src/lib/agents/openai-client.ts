import OpenAI from "openai";

declare global {
  var _openaiClient: OpenAI | undefined;
}

/**
 * Singleton OpenAI. Mantém o mesmo modelo (`gpt-4o`) usado em todo o projeto.
 * Centraliza para evitar instanciações duplicadas nos handlers de cada agente.
 */
export function getOpenAI(): OpenAI {
  if (globalThis._openaiClient) return globalThis._openaiClient;
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY não configurada");
  }
  globalThis._openaiClient = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  return globalThis._openaiClient;
}

export const AGENT_MODEL = "gpt-4o";

/**
 * Helper para chamar um agente que retorna JSON estruturado. Faz validação
 * defensiva: se o parse falhar, retorna o erro original capturado.
 */
export async function callJsonAgent<T>(opts: {
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
  maxTokens?: number;
}): Promise<T> {
  try {
    const completion = await getOpenAI().chat.completions.create({
      model: AGENT_MODEL,
      messages: [
        { role: "system", content: opts.systemPrompt },
        { role: "user", content: opts.userPrompt },
      ],
      temperature: opts.temperature ?? 0.2,
      max_tokens: opts.maxTokens ?? 2500,
      response_format: { type: "json_object" },
    });

    const content = completion.choices[0]?.message?.content || "{}";
    try {
      return JSON.parse(content) as T;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "JSON parse error";
      throw new Error(`Agente retornou JSON inválido: ${msg}`);
    }
  } catch (err) {
    wrapOpenAIError(err);
  }
}

function wrapOpenAIError(err: unknown): never {
  if (isOpenAIQuotaError(err)) {
    throw new Error(
      "Cota da OpenAI esgotada (429). Configure ANTHROPIC_API_KEY e DOCUMENT_ANALYSIS_PROVIDER=anthropic, ou TRANSCRIPT_EXTRACTOR_PROVIDER=anthropic para transcrições."
    );
  }
  throw err;
}

function isOpenAIQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes("429") ||
    msg.toLowerCase().includes("quota") ||
    msg.toLowerCase().includes("exceeded your current")
  );
}

/** Helper para agente que retorna apenas texto (ex.: mermaid). */
export async function callTextAgent(opts: {
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
  maxTokens?: number;
}): Promise<string> {
  try {
    const completion = await getOpenAI().chat.completions.create({
      model: AGENT_MODEL,
      messages: [
        { role: "system", content: opts.systemPrompt },
        { role: "user", content: opts.userPrompt },
      ],
      temperature: opts.temperature ?? 0.2,
      max_tokens: opts.maxTokens ?? 2500,
    });

    return completion.choices[0]?.message?.content?.trim() ?? "";
  } catch (err) {
    wrapOpenAIError(err);
  }
}
