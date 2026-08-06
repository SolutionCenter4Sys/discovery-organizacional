import OpenAI from "openai";
import { buildDocumentAnalysisPrompt } from "@/lib/document-analysis-prompt";
import { prepareDocumentContent } from "@/lib/document-chunking";
import type { DocumentAnalysisResult } from "@/lib/documents/document-analysis-types";
import { callAnthropicJsonAgent } from "@/lib/flowchart/transcript-flow/anthropic-json-client";
import {
  getDocumentAnalysisModel,
  getDocumentAnalysisProvider,
  isOpenAIQuotaError,
} from "@/lib/documents/document-analysis-env";

const ANALYSIS_MAX_TOKENS = 16_384;

function getOpenAI() {
  const key = process.env.OPENAI_API_KEY;
  if (!key) {
    throw new Error("OpenAI API key not configured");
  }
  return new OpenAI({ apiKey: key });
}

export interface RunDocumentAnalysisInput {
  documentText: string;
  fileName: string;
  pdfBase64?: string | null;
}

export class DocumentAnalysisError extends Error {
  code: string;

  constructor(message: string, code: string) {
    super(message);
    this.code = code;
  }
}

async function analyzeWithAnthropic(
  preparedText: string,
  fileName: string
): Promise<DocumentAnalysisResult> {
  const systemPrompt = buildDocumentAnalysisPrompt();
  const userPrompt = `Analise o seguinte documento e extraia as informações do processo:\n\nArquivo: ${fileName}\n\n---\n${preparedText}\n---`;

  const res = await callAnthropicJsonAgent<DocumentAnalysisResult>({
    systemPrompt,
    userPrompt,
    model: getDocumentAnalysisModel(),
    temperature: 0.3,
    maxTokens: ANALYSIS_MAX_TOKENS,
  });
  return res.data;
}

async function analyzeWithOpenAI(
  preparedText: string,
  fileName: string,
  pdfBase64?: string | null
): Promise<DocumentAnalysisResult> {
  type ChatMessage = OpenAI.Chat.Completions.ChatCompletionMessageParam;

  const userContent: ChatMessage["content"] = pdfBase64
    ? [
        {
          type: "file" as const,
          file: {
            filename: fileName,
            file_data: `data:application/pdf;base64,${pdfBase64}`,
          },
        },
        {
          type: "text" as const,
          text: "Analise este documento e extraia as informações do processo.",
        },
      ]
    : `Analise o seguinte documento e extraia as informações do processo:\n\n---\n${preparedText}\n---`;

  const completion = await getOpenAI().chat.completions.create({
    model: "gpt-4o",
    messages: [
      { role: "system", content: buildDocumentAnalysisPrompt() },
      { role: "user", content: userContent },
    ],
    temperature: 0.3,
    max_tokens: ANALYSIS_MAX_TOKENS,
    response_format: { type: "json_object" },
  });

  const choice = completion.choices[0];
  if (choice?.finish_reason === "length") {
    throw new DocumentAnalysisError(
      "Análise incompleta — documento muito extenso para processar de uma vez.",
      "RESPONSE_TRUNCATED"
    );
  }

  const content = choice?.message?.content || "{}";
  try {
    return JSON.parse(content) as DocumentAnalysisResult;
  } catch {
    throw new DocumentAnalysisError(
      "Análise incompleta — documento muito extenso para processar de uma vez.",
      "RESPONSE_TRUNCATED"
    );
  }
}

/**
 * Executa análise semântica de um documento (Q11–Q20 prefill).
 * Provider: OpenAI (default) ou Anthropic via DOCUMENT_ANALYSIS_PROVIDER=anthropic.
 */
export async function runDocumentAnalysis(
  input: RunDocumentAnalysisInput
): Promise<DocumentAnalysisResult> {
  const { documentText, fileName, pdfBase64 } = input;

  if (!documentText.trim() && !pdfBase64) {
    throw new DocumentAnalysisError(
      "Nenhum conteúdo para analisar",
      "EMPTY_CONTENT"
    );
  }

  const preparedText = documentText.trim()
    ? await prepareDocumentContent(documentText, fileName)
    : "";

  const provider = getDocumentAnalysisProvider();

  // PDF com vision ainda exige OpenAI
  if (pdfBase64) {
    if (!process.env.OPENAI_API_KEY?.trim()) {
      throw new DocumentAnalysisError(
        "Análise de PDF requer OPENAI_API_KEY configurada.",
        "OPENAI_REQUIRED"
      );
    }
    try {
      return await analyzeWithOpenAI(preparedText, fileName, pdfBase64);
    } catch (err) {
      if (isOpenAIQuotaError(err)) {
        throw new DocumentAnalysisError(
          "Cota da OpenAI esgotada. PDF com vision ainda não suporta Anthropic — use DOCX/TXT/VTT ou recarregue créditos OpenAI.",
          "OPENAI_QUOTA_EXCEEDED"
        );
      }
      throw err;
    }
  }

  if (provider === "anthropic") {
    return analyzeWithAnthropic(preparedText, fileName);
  }

  try {
    return await analyzeWithOpenAI(preparedText, fileName);
  } catch (err) {
    if (isOpenAIQuotaError(err) && process.env.ANTHROPIC_API_KEY?.trim()) {
      console.warn(
        "[run-document-analysis] OpenAI quota exceeded — fallback Anthropic"
      );
      return analyzeWithAnthropic(preparedText, fileName);
    }
    if (isOpenAIQuotaError(err)) {
      throw new DocumentAnalysisError(
        "Cota da OpenAI esgotada. Configure ANTHROPIC_API_KEY e DOCUMENT_ANALYSIS_PROVIDER=anthropic no .env.",
        "OPENAI_QUOTA_EXCEEDED"
      );
    }
    throw err;
  }
}
