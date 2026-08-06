import type { ProcessFlowchart } from "@/types";

/**
 * Mescla resposta de PATCH /flowchart/fields sem sobrescrever o grafo
 * em edição local (rascunho não publicado).
 */
export function mergeFlowchartFieldPatch(
  current: ProcessFlowchart,
  patched: ProcessFlowchart
): ProcessFlowchart {
  return {
    ...patched,
    id: current.id,
    version: current.version,
    edit_generation: current.edit_generation,
    reactflow_json: current.reactflow_json,
    mermaid_definition: current.mermaid_definition,
  };
}
