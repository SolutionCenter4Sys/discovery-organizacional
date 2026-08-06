/**
 * Normalizer compartilhado ImportGraph → ReactFlowJson (GRPH-02).
 *
 * Topology-first: classifica tipos via geometry (classifyGraphNodes),
 * preserva bbox quando disponível e deriva edges com convenções BPM.
 * Mermaid é sempre derivado downstream via reactFlowToMermaid — nunca aqui.
 */
import { hydrateEdgesWithDefaultHandles } from "@/lib/flowchart/infer-edge-handles";
import { resolveImportLayout, resolveImportNodeSize, type LayoutSource } from "./apply-import-layout";
import { attachAnnotationsToNodes } from "./attach-annotations";
import { CURRENT_REACTFLOW_JSON_VERSION } from "@/lib/flowchart/migrate-reactflow-json";
import { nodeSizeFallback } from "@/lib/flowchart/node-size-fallback";
import { resolveRegisteredEdgeType } from "@/lib/flowchart/registered-edge-types";
import {
  appendBranchLabelWarnings,
  normalizeBranchLabel,
} from "./branch-label";
import type {
  FlowEdgeData,
  FlowNodeData,
  ReactFlowEdge,
  ReactFlowJson,
  ReactFlowNode,
} from "@/types";
import type { ImportAnnotation, ImportGraph } from "../types";
import {
  classifyGraphNodes,
  getLastClassificationWarnings,
} from "./classify-node-type";

export interface GraphToReactFlowOptions {
  /** Default true — importações novas sempre passam por dagre LR. */
  applyAutoLayout?: boolean;
  aiRunId?: string;
  aiModel?: string;
  /** Offset do frame (ex.: origem Miro) — subtraído de bbox.x/y. */
  frameOrigin?: { x: number; y: number };
}

export interface GraphToReactFlowResult {
  json: ReactFlowJson;
  warnings: string[];
  layoutSource: LayoutSource;
  bboxCoverage: number;
  annotations?: ImportAnnotation[];
}

export function graphToReactFlow(
  graph: ImportGraph,
  options: GraphToReactFlowOptions = {}
): GraphToReactFlowResult {
  const warnings = [...(graph.warnings ?? [])];

  if (graph.nodes.length === 0 && graph.edges.length === 0) {
    warnings.push("Grafo vazio — nenhum nó ou aresta importado");
  }

  const typeByNodeId = classifyGraphNodes(graph.nodes, graph.edges);
  warnings.push(...getLastClassificationWarnings());

  const frameOrigin = options.frameOrigin ?? { x: 0, y: 0 };

  const nodeIds = new Set<string>();

  const nodes: ReactFlowNode[] = graph.nodes.map((node) => {
    nodeIds.add(node.id);
    const type = typeByNodeId.get(node.id) ?? "action";
    const { width: w, height: h } = resolveImportNodeSize(node, type);
    const x = (node.bbox?.x ?? 0) - frameOrigin.x;
    const y = (node.bbox?.y ?? 0) - frameOrigin.y;

    const data: FlowNodeData = {
      label: node.label.slice(0, 120),
      source: "ai-generated",
      ai_run_id: options.aiRunId,
      ai_model: options.aiModel,
    };

    if (type === "denseCard") {
      if (node.responsavel) data.responsavel = node.responsavel;
      if (node.systems) data.systems = node.systems;
      if (node.rawHtml) data.raw = node.rawHtml;
    }

    return {
      id: node.id,
      type,
      position: { x, y },
      width: w,
      height: h,
      data,
    };
  });

  const missingIds = new Set<string>();
  for (const edge of graph.edges) {
    if (!nodeIds.has(edge.source)) missingIds.add(edge.source);
    if (!nodeIds.has(edge.target)) missingIds.add(edge.target);
  }

  const placeholderSize = nodeSizeFallback("action");
  for (const id of missingIds) {
    warnings.push(`Nó placeholder criado para referência ausente na extração: "${id}"`);
    nodes.push({
      id,
      type: "action",
      position: { x: 0, y: 0 },
      width: placeholderSize.width,
      height: placeholderSize.height,
      data: {
        label: `[ausente: ${id}]`.slice(0, 120),
        source: "ai-generated",
        ai_run_id: options.aiRunId,
        ai_model: options.aiModel,
      },
    });
    nodeIds.add(id);
  }

  const edges: ReactFlowEdge[] = [];
  for (const edge of graph.edges) {
    const isDashed = edge.style === "dashed";
    const branchLabel = normalizeBranchLabel(edge.label);
    const edgeData: FlowEdgeData = {
      label: branchLabel,
      source: "ai-generated",
      kind: isDashed ? "exception" : "default",
      ...(options.aiRunId ? { ai_run_id: options.aiRunId } : {}),
    };

    edges.push({
      id: edge.id,
      source: edge.source,
      target: edge.target,
      type: resolveRegisteredEdgeType("smoothstep"),
      label: branchLabel,
      animated: isDashed,
      markerEnd: "arrowclosed",
      data: edgeData,
    });
  }

  warnings.push(...appendBranchLabelWarnings(typeByNodeId, edges));

  const attachResult = attachAnnotationsToNodes(
    graph.annotations ?? [],
    graph.nodes,
    frameOrigin
  );
  warnings.push(...attachResult.warnings);

  const layoutResult = resolveImportLayout(nodes, edges, graph.nodes, {
    forceDagre: options.applyAutoLayout !== false,
  });
  warnings.push(...layoutResult.warnings);

  const layoutEdges = hydrateEdgesWithDefaultHandles(
    layoutResult.nodes,
    edges
  );

  return {
    json: {
      version: CURRENT_REACTFLOW_JSON_VERSION,
      nodes: layoutResult.nodes,
      edges: layoutEdges,
    },
    warnings,
    layoutSource: layoutResult.layoutSource,
    bboxCoverage: layoutResult.bboxCoverage,
    annotations: attachResult.annotations.length > 0 ? attachResult.annotations : undefined,
  };
}
