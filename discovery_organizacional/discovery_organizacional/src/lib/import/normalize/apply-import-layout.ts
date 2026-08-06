/**
 * Política de layout híbrido para import visual (FID-04, D-01–D-05).
 *
 * ≥80% bbox → preservar posições fonte; modo híbrido posiciona órfãos via dagre
 * parcial; abaixo de 80% → dagre no grafo inteiro.
 */
import { applyDagreLayout } from "@/lib/flowchart/layout-dagre";
import { nodeSizeFallback } from "@/lib/flowchart/node-size-fallback";
import type { FlowNodeType, ReactFlowEdge, ReactFlowNode } from "@/types";
import type { ImportNode } from "../types";

export const BBOX_THRESHOLD = 0.8;

/** Bboxes menores que isso são faixas de texto Miro/PDF — não representam o card. */
export const MICRO_BBOX_MAX_WIDTH = 48;
export const MICRO_BBOX_MAX_HEIGHT = 20;

const DEFAULT_RANK_SEP = 120;

export type LayoutSource = "preserved" | "dagre" | "hybrid";

export interface ImportLayoutResult {
  nodes: ReactFlowNode[];
  layoutSource: LayoutSource;
  bboxCoverage: number;
  warnings: string[];
}

function hasValidBbox(node: ImportNode): boolean {
  const b = node.bbox;
  if (!b) return false;
  return [b.x, b.y, b.width, b.height].every((v) => Number.isFinite(v));
}

function computeBboxCoverage(graphNodes: ImportNode[]): number {
  if (graphNodes.length === 0) return 1;
  return graphNodes.filter(hasValidBbox).length / graphNodes.length;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1]! + sorted[mid]!) / 2
    : sorted[mid]!;
}

/**
 * PDF vetorial Miro: bbox costuma ser só a linha de texto, não o retângulo do card.
 */
export function bboxesUnreliableForPreserve(graphNodes: ImportNode[]): boolean {
  const withBbox = graphNodes.filter(hasValidBbox);
  if (withBbox.length < 2) return false;
  const medianW = median(withBbox.map((n) => n.bbox!.width));
  const medianH = median(withBbox.map((n) => n.bbox!.height));
  return (
    medianW < MICRO_BBOX_MAX_WIDTH || medianH < MICRO_BBOX_MAX_HEIGHT
  );
}


/** Dimensões canônicas do editor — ignora bbox fonte (NOR-01). */
export function resolveImportNodeSize(
  _node: ImportNode,
  type: FlowNodeType
): { width: number; height: number } {
  return nodeSizeFallback(type);
}

export function resolveImportLayout(
  nodes: ReactFlowNode[],
  edges: ReactFlowEdge[],
  graphNodes: ImportNode[],
  options?: { forceDagre?: boolean }
): ImportLayoutResult {
  const bboxCoverage = computeBboxCoverage(graphNodes);
  const warnings: string[] = [];

  if (options?.forceDagre) {
    return {
      nodes: applyDagreLayout(nodes, edges, { direction: "LR" }),
      layoutSource: "dagre",
      bboxCoverage,
      warnings,
    };
  }

  if (bboxCoverage < BBOX_THRESHOLD) {
    if (bboxCoverage > 0) {
      warnings.push(
        `Apenas ${Math.round(bboxCoverage * 100)}% dos nós com posição — layout automático aplicado`
      );
    }
    return {
      nodes: applyDagreLayout(nodes, edges, { direction: "LR" }),
      layoutSource: "dagre",
      bboxCoverage,
      warnings,
    };
  }

  if (bboxesUnreliableForPreserve(graphNodes)) {
    warnings.push(
      "Posições extraídas são faixas de texto (típico de PDF vetorial) — layout automático LR aplicado"
    );
    return {
      nodes: applyDagreLayout(nodes, edges, { direction: "LR" }),
      layoutSource: "dagre",
      bboxCoverage,
      warnings,
    };
  }

  if (bboxCoverage === 1) {
    return {
      nodes,
      layoutSource: "preserved",
      bboxCoverage,
      warnings,
    };
  }

  return applyHybridLayout(nodes, edges, graphNodes, bboxCoverage);
}

function applyHybridLayout(
  nodes: ReactFlowNode[],
  edges: ReactFlowEdge[],
  graphNodes: ImportNode[],
  bboxCoverage: number
): ImportLayoutResult {
  const pinnedIds = new Set(
    graphNodes.filter(hasValidBbox).map((n) => n.id)
  );
  const orphanIdSet = new Set(
    graphNodes.filter((n) => !hasValidBbox(n)).map((n) => n.id)
  );

  const pinnedNodes = nodes.filter((n) => pinnedIds.has(n.id));
  const orphanNodes = nodes.filter((n) => orphanIdSet.has(n.id));

  const orphanEdges = edges.filter(
    (e) => orphanIdSet.has(e.source) && orphanIdSet.has(e.target)
  );

  const laidOutOrphans = applyDagreLayout(orphanNodes, orphanEdges, {
    direction: "LR",
    rankSep: DEFAULT_RANK_SEP,
  });

  let offsetX = 0;
  if (pinnedNodes.length > 0 && laidOutOrphans.length > 0) {
    const maxPinnedRight = Math.max(
      ...pinnedNodes.map((n) => n.position.x + (n.width ?? 200))
    );
    const minOrphanX = Math.min(...laidOutOrphans.map((n) => n.position.x));
    offsetX = maxPinnedRight + DEFAULT_RANK_SEP - minOrphanX;
  }

  const positionedOrphans = laidOutOrphans.map((n) => ({
    ...n,
    position: {
      x: n.position.x + offsetX,
      y: n.position.y,
    },
  }));

  const nodeMap = new Map<string, ReactFlowNode>();
  for (const n of pinnedNodes) nodeMap.set(n.id, n);
  for (const n of positionedOrphans) nodeMap.set(n.id, n);

  const mergedNodes = nodes.map((n) => nodeMap.get(n.id) ?? n);

  const orphanCount = orphanIdSet.size;
  const warnings = [
    `${orphanCount} nó${orphanCount !== 1 ? "s" : ""} sem posição — layout parcial aplicado`,
  ];

  return {
    nodes: mergedNodes,
    layoutSource: "hybrid",
    bboxCoverage,
    warnings,
  };
}
