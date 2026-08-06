import type { ReactFlowEdgeType } from "@/types/flowchart";

/** Tipos de edge válidos no import e na toolbar — single source (lib pura, sem React). */
export const REGISTERED_EDGE_TYPES = [
  "smoothstep",
  "default",
  "bezier",
  "straight",
  "step",
] as const satisfies readonly ReactFlowEdgeType[];

const REGISTERED_SET = new Set<string>(REGISTERED_EDGE_TYPES);

/** Valida tipo de edge; fallback smoothstep com warn pt-BR se inválido. */
export function resolveRegisteredEdgeType(
  type: string | undefined
): ReactFlowEdgeType {
  if (type && REGISTERED_SET.has(type)) {
    return type as ReactFlowEdgeType;
  }
  if (type && type !== "smoothstep") {
    console.warn(
      `[graphToReactFlow] Tipo de aresta desconhecido "${type}" — usando smoothstep`
    );
  }
  return "smoothstep";
}
