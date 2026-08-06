import type { ImportGraph } from "../types";
import {
  computeParserConfidence,
  shouldFallbackVision,
  type ConfidenceResult,
} from "./svg-confidence";

export { type ConfidenceResult };

/** PDF Miro tem mais ruído de texto decorativo — threshold mais permissivo que SVG. */
export const PDF_THRESHOLD = 0.65;

export function shouldFallbackPdfVision(conf: ConfidenceResult): boolean {
  return conf.criticalFallback || conf.score < PDF_THRESHOLD;
}

/**
 * Confiança do extractor vetorial PDF — reutiliza pesos do SVG + heurística Miro/Skia.
 */
export function computePdfVectorConfidence(
  graph: ImportGraph,
  attemptedConnectors: number,
  flowTextCount: number
): ConfidenceResult {
  const resolvedConnectors = graph.edges.length;
  const base = computeParserConfidence(graph, attemptedConnectors, resolvedConnectors);

  const minExpectedNodes = Math.max(
    3,
    flowTextCount > 120
      ? Math.floor(flowTextCount / 22)
      : Math.floor(flowTextCount / 14)
  );
  const labeledCount = graph.nodes.filter((n) => n.label.trim()).length;
  const reasonableExtraction =
    (graph.nodes.length >= 10 &&
      graph.edges.length >= 5 &&
      labeledCount >= Math.min(8, Math.ceil(graph.nodes.length * 0.45))) ||
    (graph.nodes.length >= 6 &&
      graph.edges.length >= 4 &&
      labeledCount >= 4 &&
      labeledCount / Math.max(graph.nodes.length, 1) >= 0.6);

  const underExtracted =
    flowTextCount > 30 &&
    graph.nodes.length < minExpectedNodes &&
    !reasonableExtraction;

  const longLabelNoise =
    graph.nodes.length > 0 &&
    graph.nodes.filter((n) => n.label.length > 120).length / graph.nodes.length > 0.3;

  const criticalFallback =
    base.criticalFallback || underExtracted || longLabelNoise;

  return {
    ...base,
    criticalFallback,
  };
}

/** @deprecated Use shouldFallbackPdfVision para PDF */
export { shouldFallbackVision };
