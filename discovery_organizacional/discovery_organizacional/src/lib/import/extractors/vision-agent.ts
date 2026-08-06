/**
 * Agente de visão estrutural — OpenAI Structured Outputs strict.
 * Retorna shapes geométricas (ImportNodeShape), não FlowNodeType BPM.
 */
import { LengthFinishReasonError } from "openai/error";
import { zodResponseFormat } from "openai/helpers/zod";
import { getOpenAI } from "@/lib/agents/openai-client";
import { visionGraphLlmSchema, type VisionGraphLlmOutput } from "./vision-schema";
import {
  buildVisionTokenUsage,
  getVisionModel,
  isReasoningVisionModel,
  type VisionTokenUsage,
} from "./vision-model";
import {
  VISION_SYSTEM_PROMPT,
  buildVisionUserPrompt,
  buildVisionTileUserPrompt,
} from "./vision-prompts";
import type { TileRegion } from "./image-tiling";

export const VISION_MAX_TOKENS = 16_384;

export const DENSE_DIAGRAM_ERROR =
  "Diagrama muito denso para extração em uma passagem — tente exportar em resolução menor ou dividir o fluxo em partes.";

export interface VisionGraphAgentOpts {
  imageBuffer: Buffer;
  mimeType: string;
  fileName?: string;
  tileIndex?: number;
  tileRegion?: TileRegion;
  totalTiles?: number;
  /** Override pontual (benchmark); default `getVisionModel()`. */
  model?: string;
}

export interface VisionGraphAgentResult {
  graph: VisionGraphLlmOutput;
  usage: VisionTokenUsage;
  finish_reason: string | null;
}

/**
 * Uma chamada ao agente de visão. Lança LengthFinishReasonError quando
 * max_tokens esgota antes de completar o JSON estruturado.
 */
export async function callVisionGraphAgentOnce(
  opts: VisionGraphAgentOpts
): Promise<VisionGraphAgentResult> {
  const model = opts.model ?? getVisionModel();
  const dataUrl = `data:${opts.mimeType};base64,${opts.imageBuffer.toString("base64")}`;

  const userText =
    opts.tileRegion !== undefined && opts.tileIndex !== undefined
      ? buildVisionTileUserPrompt(
          opts.fileName,
          opts.tileIndex,
          opts.tileRegion,
          opts.totalTiles ?? 1
        )
      : buildVisionUserPrompt(opts.fileName);

  const completion = await getOpenAI().chat.completions.parse({
    model,
    messages: [
      { role: "system", content: VISION_SYSTEM_PROMPT },
      {
        role: "user",
        content: [
          {
            type: "image_url",
            image_url: { url: dataUrl, detail: "high" },
          },
          {
            type: "text",
            text: userText,
          },
        ],
      },
    ],
    response_format: zodResponseFormat(visionGraphLlmSchema, "vision_import_graph"),
    ...(isReasoningVisionModel(model)
      ? { max_completion_tokens: VISION_MAX_TOKENS }
      : { temperature: 0.1, max_tokens: VISION_MAX_TOKENS }),
  });

  const message = completion.choices[0]?.message;
  if (message?.refusal) {
    throw new Error(`Modelo recusou a extração: ${message.refusal}`);
  }
  if (!message?.parsed) {
    throw new Error("Agente de visão retornou resposta vazia ou inválida");
  }

  const usage = buildVisionTokenUsage(model, completion.usage ?? {});

  return {
    graph: message.parsed,
    usage,
    finish_reason: completion.choices[0]?.finish_reason ?? null,
  };
}

/** Alias estável — delega para callVisionGraphAgentOnce. */
export async function callVisionGraphAgent(
  opts: VisionGraphAgentOpts
): Promise<VisionGraphAgentResult> {
  return callVisionGraphAgentOnce(opts);
}

export { LengthFinishReasonError };
