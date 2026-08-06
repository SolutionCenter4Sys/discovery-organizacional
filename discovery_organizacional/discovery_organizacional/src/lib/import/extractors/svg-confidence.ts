import type { ImportGraph } from "../types";

export const THRESHOLD = 0.8;

export interface ConfidenceResult {
  score: number;
  criticalFallback: boolean;
  signals: {
    shapeRecognitionRate: number;
    connectorResolutionRate: number;
    hasTerminals: boolean;
  };
}

const W_SHAPE = 0.45;
const W_CONNECTOR = 0.45;
const W_TERMINAL = 0.1;

export function computeParserConfidence(
  graph: ImportGraph,
  attemptedConnectors: number,
  resolvedConnectors: number
): ConfidenceResult {
  const n = graph.nodes.length;
  const unknownCount = graph.nodes.filter((node) => node.shape === "unknown").length;

  const criticalFallback =
    n === 0 ||
    (n >= 2 && graph.edges.length === 0) ||
    (n > 0 && unknownCount / n > 0.5);

  const shapeRecognitionRate = n === 0 ? 0 : (n - unknownCount) / n;
  const connectorResolutionRate =
    attemptedConnectors === 0 ? 1 : resolvedConnectors / attemptedConnectors;
  const hasTerminals = graph.nodes.some((node) => node.shape === "ellipse");

  const score =
    W_SHAPE * shapeRecognitionRate +
    W_CONNECTOR * connectorResolutionRate +
    W_TERMINAL * (hasTerminals ? 1 : 0);

  return {
    score,
    criticalFallback,
    signals: { shapeRecognitionRate, connectorResolutionRate, hasTerminals },
  };
}

export function shouldFallbackVision(conf: ConfidenceResult): boolean {
  return conf.criticalFallback || conf.score < THRESHOLD;
}
