/**
 * Extração de texto de PDF/TXT e transcrição de imagens de fluxograma
 * para uso no servidor (Node.js).
 *
 * PDF: usa `pdf-parse` v1.x (sem dependências de canvas/browser).
 * Imagens (PNG/JPG/WEBP): usa gpt-4o com visão para transcrever o fluxograma
 *   em lista estruturada de etapas, preservando atores, decisões e sistemas.
 *
 * Todas as funções retornam `{ ok, text, error }` em vez de lançar.
 */

import OpenAI from "openai";
import { splitImageIntoTiles } from "@/lib/import/extractors/image-tiling";

export interface PdfExtractResult {
  text: string;
  ok: boolean;
  error?: string;
}

const IMAGE_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif",
]);

const IMAGE_TRANSCRIPTION_MAX_TOKENS = 8000;

const TRANSCRIPTION_SYSTEM_PROMPT = `Você é um analista de processos especializado em leitura de fluxogramas e diagramas BPM.
Sua tarefa é transcrever fielmente o conteúdo visual de um fluxograma em texto estruturado.
Responda sempre em pt-BR.`;

function buildTranscriptionUserPrompt(fileName: string, partLabel?: string): string {
  const partHint = partLabel
    ? `\n\nEste recorte corresponde a ${partLabel} do diagrama completo.`
    : "";

  return `Transcreva este fluxograma/diagrama de processo em formato de texto estruturado.${partHint}

Inclua obrigatoriamente:
1. GATILHO/INÍCIO: o que dispara o processo
2. ETAPAS NUMERADAS: cada passo na ordem correta, com ator responsável e sistema utilizado (se visível)
3. DECISÕES: cada gateway/losango com suas condições (Sim/Não, aprovado/reprovado, etc.) e os caminhos resultantes
4. EXCEÇÕES/DESVIOS: caminhos alternativos e tratamento de erros
5. CRITÉRIO DE FIM: condição(ões) que encerram o processo

Formato de saída:
[FLUXOGRAMA TRANSCRITO — ${fileName}]

GATILHO: <descreva>

ETAPAS:
1. <Ator> — <Ação> | Sistema: <sistema ou "não identificado">
2. ...

DECISÕES:
- <Condição>: SE <X> → <etapa Y> | SE NÃO → <etapa Z>

EXCEÇÕES:
- <descreva desvios e tratamentos>

CRITÉRIO DE FIM: <descreva>

SISTEMAS IDENTIFICADOS: <lista separada por vírgula>
ATORES IDENTIFICADOS: <lista separada por vírgula>`;
}

export function isImageMimeType(mimeType: string): boolean {
  return IMAGE_MIME_TYPES.has(mimeType.toLowerCase());
}

async function transcribeImageBuffer(
  client: OpenAI,
  buffer: Buffer,
  mimeType: string,
  fileName: string,
  partLabel?: string
): Promise<{ text: string; truncated: boolean }> {
  const base64 = buffer.toString("base64");
  const dataUrl = `data:${mimeType};base64,${base64}`;

  const completion = await client.chat.completions.create({
    model: "gpt-4o",
    max_tokens: IMAGE_TRANSCRIPTION_MAX_TOKENS,
    messages: [
      { role: "system", content: TRANSCRIPTION_SYSTEM_PROMPT },
      {
        role: "user",
        content: [
          {
            type: "image_url",
            image_url: { url: dataUrl, detail: "high" },
          },
          {
            type: "text",
            text: buildTranscriptionUserPrompt(fileName, partLabel),
          },
        ],
      },
    ],
  });

  const text = (completion.choices[0]?.message?.content ?? "").trim();
  const truncated = completion.choices[0]?.finish_reason === "length";
  return { text, truncated };
}

/**
 * Transcreve uma imagem de fluxograma usando gpt-4o com visão.
 * Retorna texto estruturado pronto para consumo pelo input-validator.
 * Usa tiling automático quando a transcrição esgota max_tokens.
 */
export async function extractImageFlowchart(
  buffer: Buffer,
  mimeType: string,
  fileName: string
): Promise<PdfExtractResult> {
  if (!process.env.OPENAI_API_KEY) {
    return {
      text: "",
      ok: false,
      error: "OPENAI_API_KEY não configurada — não é possível transcrever imagem.",
    };
  }
  if (!buffer || buffer.length === 0) {
    return { text: "", ok: false, error: "Buffer de imagem vazio." };
  }

  try {
    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const first = await transcribeImageBuffer(client, buffer, mimeType, fileName);

    if (!first.truncated) {
      return { text: first.text, ok: first.text.length > 0 };
    }

    const tiles = await splitImageIntoTiles(buffer, mimeType);
    if (tiles.length <= 1) {
      return {
        text: first.text,
        ok: first.text.length > 0,
        error: first.text.length > 0
          ? undefined
          : "Transcrição incompleta — diagrama muito extenso.",
      };
    }

    const parts: string[] = [];
    for (const tile of tiles) {
      const partLabel = `parte ${tile.index + 1}/${tiles.length}`;
      const part = await transcribeImageBuffer(
        client,
        tile.buffer,
        tile.mimeType,
        fileName,
        partLabel
      );
      if (part.text) {
        parts.push(`[PARTE ${tile.index + 1}/${tiles.length}]\n${part.text}`);
      }
      if (part.truncated) {
        return {
          text: "",
          ok: false,
          error:
            "Transcrição incompleta — diagrama muito denso. Tente exportar em resolução menor ou dividir o fluxo.",
        };
      }
    }

    const header = `[FLUXOGRAMA TRANSCRITO — ${fileName}]`;
    const combined = `${header}\n\n${parts.join("\n\n---\n\n")}`;
    return { text: combined, ok: combined.length > header.length };
  } catch (err) {
    return {
      text: "",
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/**
 * Extrai texto de um Buffer PDF.
 */
export async function extractPdfText(buffer: Buffer): Promise<PdfExtractResult> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const pdfParse = require("pdf-parse") as (
      buf: Buffer
    ) => Promise<{ text: string }>;
    const result = await pdfParse(buffer);
    const text = (result.text ?? "").trim();
    return { text, ok: text.length > 0 };
  } catch (err) {
    return {
      text: "",
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/**
 * Extrai texto de um arquivo (PDF ou texto plano).
 * Para PDF: tenta extração via pdf-parse; se falhar, retorna `ok: false`.
 * Para texto plano: lê diretamente.
 */
export async function extractFileText(file: File): Promise<PdfExtractResult> {
  const isPdf =
    file.type === "application/pdf" ||
    file.name.toLowerCase().endsWith(".pdf");

  if (isPdf) {
    const buffer = Buffer.from(await file.arrayBuffer());
    return extractPdfText(buffer);
  }

  try {
    const text = (await file.text()).trim();
    return { text, ok: text.length > 0 };
  } catch (err) {
    return {
      text: "",
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
