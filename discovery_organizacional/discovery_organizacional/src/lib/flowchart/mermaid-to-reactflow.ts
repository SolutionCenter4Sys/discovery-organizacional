/**
 * Converte um Mermaid `flowchart LR` (formato AS-IS gerado pelo Agent 5)
 * em um `ReactFlowJson` pronto para o editor visual.
 *
 * Reaproveita `extractBpmNodes` / `extractBpmEdges` de `mermaid-bpm.ts`,
 * mapeia tipos BPM → tipos React Flow via `infer-node-type.ts`, aplica
 * `class X type` quando declarado e usa layout `dagre` para posicionar.
 */
import {
  extractBpmEdges,
  extractBpmNodes,
  validateMermaidLR,
} from "@/lib/mermaid-bpm";
import { bpmTypeToFlowType } from "./infer-node-type";
import { applyDagreLayout } from "./layout-dagre";
import type {
  FlowEdgeData,
  FlowNodeData,
  FlowNodeType,
  ReactFlowEdge,
  ReactFlowJson,
  ReactFlowNode,
  SourceAttribution,
} from "@/types";

const VALID_CLASSES: ReadonlySet<FlowNodeType> = new Set<FlowNodeType>([
  "start",
  "end",
  "action",
  "decision",
  "subprocess",
  "system",
  "data",
  "denseCard",
]);

/**
 * Extrai linhas `class id1,id2 className` e devolve um mapa node_id →
 * FlowNodeType. Usado para preservar a cor/tipo explicitado pelo agente.
 */
function extractClassAssignments(mermaid: string): Map<string, FlowNodeType> {
  const result = new Map<string, FlowNodeType>();
  // IDs na mesma linha — não usar \s no grupo 1 (evita atravessar \n e fundir linhas class).
  const re = /^\s*class\s+([a-zA-Z0-9_, ]+)\s+([a-zA-Z_]+)\s*$/gm;
  let m: RegExpExecArray | null;
  while ((m = re.exec(mermaid)) !== null) {
    const ids = m[1]
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean);
    const cls = m[2].trim() as FlowNodeType;
    if (!VALID_CLASSES.has(cls)) continue;
    for (const id of ids) result.set(id, cls);
  }
  return result;
}

export interface MermaidToReactFlowOptions {
  /** Atribuição default aplicada aos nós/edges quando não há contexto. */
  defaultSource?: SourceAttribution;
  /** ai_run_id propagado para os nodes/edges (rastreabilidade). */
  aiRunId?: string;
  /** Nome do modelo (ex.: 'gpt-4o'). */
  aiModel?: string;
}

export interface MermaidConversionResult {
  json: ReactFlowJson;
  warnings: string[];
}

export function mermaidToReactFlow(
  mermaid: string,
  options: MermaidToReactFlowOptions = {}
): MermaidConversionResult {
  const warnings: string[] = [];

  const validation = validateMermaidLR(mermaid);
  if (!validation.ok) {
    throw new Error(
      `Mermaid inválido para conversão: ${validation.error ?? "desconhecido"}`
    );
  }

  const source: SourceAttribution = options.defaultSource ?? "ai-generated";
  const bpmNodes = extractBpmNodes(mermaid);
  const bpmEdges = extractBpmEdges(mermaid);
  const classAssignments = extractClassAssignments(mermaid);

  if (!bpmNodes.length) {
    warnings.push("Nenhum nó BPM detectado no Mermaid.");
  }

  const nodeMap = new Map<string, ReactFlowNode>();
  for (const n of bpmNodes) {
    if (nodeMap.has(n.id)) continue;
    // Priorize a classe explicitada pelo agente; cai na heurística se ausente.
    const flowType = classAssignments.get(n.id) ?? bpmTypeToFlowType(n.type, n.label);
    const data: FlowNodeData = {
      label: n.label,
      source,
      ai_run_id: options.aiRunId,
      ai_model: options.aiModel,
    };
    nodeMap.set(n.id, {
      id: n.id,
      type: flowType,
      position: { x: 0, y: 0 },
      data,
    });
  }

  const edges: ReactFlowEdge[] = bpmEdges.map((e, idx) => {
    if (!nodeMap.has(e.from) || !nodeMap.has(e.to)) {
      warnings.push(
        `Edge ${e.from}→${e.to} aponta para nó inexistente; será descartada.`
      );
    }
    const edgeData: FlowEdgeData = {
      label: e.label,
      source,
      kind: e.dotted ? "exception" : "default",
    };
    return {
      id: `e-${idx}-${e.from}-${e.to}`,
      source: e.from,
      target: e.to,
      type: "smoothstep",
      label: e.label,
      animated: e.dotted,
      data: edgeData,
    };
  });

  const validEdges = edges.filter(
    (e) => nodeMap.has(e.source) && nodeMap.has(e.target)
  );

  const positioned = applyDagreLayout(
    Array.from(nodeMap.values()),
    validEdges,
    { direction: "LR" }
  );

  return {
    json: {
      version: 1,
      nodes: positioned,
      edges: validEdges,
    },
    warnings,
  };
}
