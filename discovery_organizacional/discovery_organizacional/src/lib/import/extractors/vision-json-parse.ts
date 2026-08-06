import { visionGraphLlmSchema, type VisionGraphLlmOutput } from "./vision-schema";

/** Extrai JSON de resposta de LLM (bloco markdown ou objeto bruto). */
export function parseVisionGraphJson(text: string): VisionGraphLlmOutput {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced?.[1]?.trim() ?? trimmed;

  let parsed: unknown;
  try {
    parsed = JSON.parse(candidate);
  } catch {
    const start = candidate.indexOf("{");
    const end = candidate.lastIndexOf("}");
    if (start === -1 || end <= start) {
      throw new Error("Resposta não contém JSON válido");
    }
    parsed = JSON.parse(candidate.slice(start, end + 1));
  }

  const result = visionGraphLlmSchema.safeParse(parsed);
  if (!result.success) {
    throw new Error(`JSON inválido para schema de visão: ${result.error.message}`);
  }
  return result.data;
}

export const VISION_JSON_INSTRUCTION = `Responda APENAS com um objeto JSON válido (sem markdown, sem comentários) com esta estrutura:
{
  "nodes": [{ "id": "n1", "label": "...", "shape": "rectangle|sticky|rhombus|ellipse|card|parallelogram|trapezoid|cloud|unknown", "bbox": { "x": 0, "y": 0, "width": 10, "height": 10 } | null }],
  "edges": [{ "id": "e1", "source": "n1", "target": "n2", "label": null, "style": "solid" | "dashed" | null }],
  "annotations": [{ "text": "...", "kind": "contextual", "attachToNodeId": null, "bbox": null }] | null
}`;
