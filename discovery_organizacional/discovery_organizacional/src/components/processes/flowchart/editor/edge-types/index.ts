import type { EdgeTypes } from "@xyflow/react";
import { EditableEdge } from "./editable-edge";
import { REGISTERED_EDGE_TYPES } from "@/lib/flowchart/registered-edge-types";

export { REGISTERED_EDGE_TYPES };

/**
 * Registro de tipos de edge customizados (EDGE-02).
 *
 * Para adicionar um novo tipo:
 * 1. Criar componente `*-edge.tsx` (ou reutilizar EditableEdge).
 * 2. Adicionar uma linha em EDGE_TYPES abaixo.
 * 3. Incluir a chave em REGISTERED_EDGE_TYPES (`registered-edge-types.ts`)
 *    e na union ReactFlowEdgeType em `flowchart.ts`.
 * Proibido adicionar switch de tipo em canvas.tsx — use este registry.
 */
export const EDGE_TYPES: EdgeTypes = {
  smoothstep: EditableEdge,
  default: EditableEdge,
  bezier: EditableEdge,
  straight: EditableEdge,
  step: EditableEdge,
};
