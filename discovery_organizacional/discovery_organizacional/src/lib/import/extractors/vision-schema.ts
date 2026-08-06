/**
 * Schema Zod geometry-first para saída bruta do LLM de visão.
 * Espelha ImportNodeShape — não FlowNodeType BPM.
 */
import { z } from "zod";

const importNodeShapeEnum = z.enum([
  "rectangle",
  "sticky",
  "rhombus",
  "ellipse",
  "card",
  "parallelogram",
  "trapezoid",
  "cloud",
  "unknown",
]);

const visionBboxSchema = z.object({
  x: z.number(),
  y: z.number(),
  width: z.number(),
  height: z.number(),
});

export const visionNodeSchema = z.object({
  id: z.string().describe("ID estável único, ex.: n1, n2"),
  label: z.string().describe("Texto legível no nó; string vazia se ilegível"),
  shape: importNodeShapeEnum.describe(
    "Geometria visual: losango=rhombus, retângulo/sticky=rectangle|sticky, oval=ellipse"
  ),
  bbox: visionBboxSchema.nullable().describe("Coordenadas em pixels da imagem ou null"),
});

export const visionEdgeSchema = z.object({
  id: z.string(),
  source: z.string(),
  target: z.string(),
  label: z.string().nullable().describe("Label da seta ou null"),
  style: z.enum(["solid", "dashed"]).nullable(),
});

export const visionAnnotationSchema = z.object({
  text: z.string().describe("Texto contextual (citação, bullet) fora do esqueleto do fluxo"),
  kind: z.enum(["contextual"]).describe("Tipo de anotação — extensível por adição de literais"),
  attachToNodeId: z
    .string()
    .nullable()
    .optional()
    .describe("ID do nó alvo — opcional na extração, resolvido no normalizer"),
  bbox: visionBboxSchema
    .nullable()
    .optional()
    .describe("Bounding box da anotação na imagem ou omitido/null"),
});

/** Saída bruta do LLM — uma camada antes de ImportGraph */
export const visionGraphLlmSchema = z.object({
  nodes: z.array(visionNodeSchema).min(1),
  edges: z.array(visionEdgeSchema),
  annotations: z
    .array(visionAnnotationSchema)
    .nullable()
    .optional()
    .describe("Textos contextuais separados do esqueleto do fluxo"),
});

export type VisionGraphLlmOutput = z.infer<typeof visionGraphLlmSchema>;
