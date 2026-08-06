/**
 * Pré-processamento de documentos longos para consumo por agentes LLM.
 * Usado pelo input-validator e pela rota document-analysis.
 */
import { callTextAgent } from "@/lib/agents/openai-client";

/** Limite de chars por documento antes de chunking. */
export const DOC_CHAR_LIMIT = 40_000;
/** Tamanho de cada chunk para pré-sumarização. */
export const CHUNK_SIZE = 10_000;

async function summarizeChunk(chunk: string, fileName: string): Promise<string> {
  try {
    const summary = await callTextAgent({
      systemPrompt:
        "Você é um analista de processos. Resuma o trecho abaixo focando exclusivamente em: " +
        "etapas do processo (em ordem), atores responsáveis, sistemas utilizados, " +
        "decisões/gateways e exceções. Descarte informações de layout, histórico de versão, " +
        "cabeçalho/rodapé e metadados do documento. Responda em pt-BR.",
      userPrompt: `Trecho do documento "${fileName}":\n\n${chunk}`,
      temperature: 0.1,
      maxTokens: 800,
    });
    return summary.trim() || chunk.slice(0, 1000);
  } catch {
    return chunk.slice(0, 1000);
  }
}

/**
 * Reduz documentos acima de DOC_CHAR_LIMIT via sumarização em chunks paralelos.
 * Documentos menores retornam o texto integral.
 */
export async function prepareDocumentContent(
  text: string,
  fileName: string
): Promise<string> {
  const trimmed = text.trim();

  if (trimmed.length <= DOC_CHAR_LIMIT) {
    return trimmed;
  }

  const chunks: string[] = [];
  for (let i = 0; i < trimmed.length; i += CHUNK_SIZE) {
    chunks.push(trimmed.slice(i, i + CHUNK_SIZE));
  }

  const summaries = await Promise.all(
    chunks.map((chunk, idx) =>
      summarizeChunk(chunk, `${fileName} — parte ${idx + 1}/${chunks.length}`)
    )
  );

  return (
    `[RESUMO CONSOLIDADO DE ${chunks.length} PARTES — ${fileName}]\n\n` +
    summaries.join("\n\n---\n\n")
  );
}
