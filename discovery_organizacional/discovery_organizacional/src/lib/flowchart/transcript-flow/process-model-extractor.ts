import { callJsonAgent } from "@/lib/agents/openai-client";
import { callAnthropicJsonAgent } from "./anthropic-json-client";
import { formatTranscriptForPrompt } from "./parse-meeting-transcript";
import {
  getTranscriptExtractorModel,
  getTranscriptExtractorProvider,
  getTranscriptMergeModel,
  type TranscriptFlowProvider,
} from "./transcript-flow-env";
import type { ParsedMeetingTranscript, ProcessModel } from "./types";

export const PROCESS_MODEL_JSON_SCHEMA = `{
  "meta": {
    "processName": "string",
    "processExperts": ["speakers que DESCREVEM o processo (analistas/experts)"],
    "speakers": ["todos os participantes"],
    "sourceFile": "string opcional"
  },
  "elements": [
    {
      "id": "snake_case único",
      "kind": "start_event | end_event | activity | gateway_exclusive | system_task | subprocess | wait_event",
      "label": "BPMN: infinitivo em activity, pergunta? em gateway, substantivo+estado em event",
      "actor": "papel humano opcional (PMO, Cliente)",
      "system": "nome do sistema se system_task",
      "sourceQuote": "trecho literal da transcrição",
      "speaker": "quem disse"
    }
  ],
  "edges": [
    { "from": "id", "to": "id", "label": "Sim|Não|...", "exceptional": false }
  ]
}`;

const SYSTEM_PROMPT = `Você é analista de processos sênior especializado em BPMN 2.0.
Extraia um modelo de processo AS-IS a partir de uma TRANSCRIÇÃO DE REUNIÃO.

REGRAS CRÍTICAS DE TIPAGEM:
- activity: VERBO NO INFINITIVO + objeto. Ex: "Preparar NPS", "Enviar e-mail". NUNCA use {losango} para atividades.
- gateway_exclusive: APENAS bifurcações reais com 2+ caminhos. Label = pergunta fechada terminando em "?". Ex: "É final do mês?", "É final do projeto?"
- start_event / end_event: substantivo + estado. Ex: "Final do mês atingido", "Fluxo encerrado"
- wait_event: espera explícita. Ex: "Aguardando final do mês"
- system_task: integração com sistema. Ex: label "Consultar dados", system "Power BI"
- NÃO invente passos — só o que está na transcrição
- Identifique quem é o ANALISTA/EXPERT que descreve o fluxo (geralmente quem fala a maior parte sobre etapas)
- Condicionais na fala ("se sim", "caso contrário") indicam gateway APENAS se houver ramificação distinta
- "Preparar NPS" após "se sim" é ACTIVITY, não gateway

Responda APENAS JSON válido em pt-BR.`;

export interface ExtractProcessModelResult {
  model: ProcessModel;
  llmModel: string;
  provider: TranscriptFlowProvider;
  inputTokens: number;
  outputTokens: number;
}

interface RawProcessModelResponse {
  meta?: ProcessModel["meta"];
  elements?: ProcessModel["elements"];
  edges?: ProcessModel["edges"];
}

export async function extractProcessModelFromTranscript(
  transcript: ParsedMeetingTranscript,
  options?: { model?: string; provider?: TranscriptFlowProvider; fileName?: string }
): Promise<ExtractProcessModelResult> {
  const provider = options?.provider ?? getTranscriptExtractorProvider();
  const model = options?.model ?? getTranscriptExtractorModel();
  const formatted = formatTranscriptForPrompt(transcript);

  const userPrompt = `## Transcrição da reunião
${options?.fileName ? `Arquivo: ${options.fileName}\n` : ""}
Participantes: ${transcript.speakers.join(", ")}

${formatted}

## Tarefa
Extraia o ProcessModel JSON seguindo o schema:
${PROCESS_MODEL_JSON_SCHEMA}

Inclua gatilho, sequência principal, gateways reais, atividades com verbo infinitivo, sistemas citados e critério de fim.`;

  if (provider === "anthropic") {
    const res = await callAnthropicJsonAgent<RawProcessModelResponse>({
      systemPrompt: SYSTEM_PROMPT,
      userPrompt,
      model,
      temperature: 0.1,
      maxTokens: 8192,
    });
    return {
      model: normalizeRawModel(res.data, transcript, options?.fileName),
      llmModel: res.model,
      provider,
      inputTokens: res.inputTokens,
      outputTokens: res.outputTokens,
    };
  }

  const data = await callJsonAgent<RawProcessModelResponse>({
    systemPrompt: SYSTEM_PROMPT,
    userPrompt,
    temperature: 0.1,
    maxTokens: 8192,
  });

  return {
    model: normalizeRawModel(data, transcript, options?.fileName),
    llmModel: model,
    provider,
    inputTokens: 0,
    outputTokens: 0,
  };
}

function normalizeRawModel(
  raw: RawProcessModelResponse,
  transcript: ParsedMeetingTranscript,
  fileName?: string
): ProcessModel {
  return {
    meta: {
      processName: raw.meta?.processName,
      processExperts: raw.meta?.processExperts ?? [],
      speakers: raw.meta?.speakers?.length
        ? raw.meta.speakers
        : transcript.speakers,
      sourceFile: fileName ?? raw.meta?.sourceFile,
    },
    elements: raw.elements ?? [],
    edges: raw.edges ?? [],
  };
}

/** Merge parcial de ProcessModels (map-reduce longo). */
export async function mergeProcessModelParts(
  parts: ProcessModel[],
  options?: { model?: string; provider?: TranscriptFlowProvider }
): Promise<ExtractProcessModelResult> {
  const provider = options?.provider ?? getTranscriptExtractorProvider();
  const model =
    options?.model ?? getTranscriptMergeModel();

  const userPrompt = `Consolide estes ${parts.length} fragmentos de ProcessModel em UM único fluxo coerente.
Remova duplicatas, preserve ordem causal, mantenha tipagem BPMN correta.

Fragmentos:
${JSON.stringify(parts, null, 2)}

Retorne JSON no schema:
${PROCESS_MODEL_JSON_SCHEMA}`;

  if (provider === "anthropic") {
    const res = await callAnthropicJsonAgent<RawProcessModelResponse>({
      systemPrompt: SYSTEM_PROMPT,
      userPrompt,
      model,
      temperature: 0.1,
      maxTokens: 8192,
    });
    return {
      model: normalizeRawModel(res.data, { turns: [], speakers: [], rawCharCount: 0 }),
      llmModel: res.model,
      provider,
      inputTokens: res.inputTokens,
      outputTokens: res.outputTokens,
    };
  }

  const data = await callJsonAgent<RawProcessModelResponse>({
    systemPrompt: SYSTEM_PROMPT,
    userPrompt,
    temperature: 0.1,
    maxTokens: 8192,
  });

  return {
    model: normalizeRawModel(data, { turns: [], speakers: [], rawCharCount: 0 }),
    llmModel: model,
    provider,
    inputTokens: 0,
    outputTokens: 0,
  };
}
