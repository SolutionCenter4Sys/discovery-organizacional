/**
 * Score heurístico de fidelidade para benchmark de modelos de visão.
 * Não substitui compareFixture/golden — referência curada por diagrama.
 */
import { fold } from "../extractors/pdf-fusion-merge";
import { normalizeLabel } from "./normalize-label";
import type { ImportGraph } from "../types";

export interface ExtractionReference {
  expectedNodeCount: number;
  expectedEdgeCount: number;
  expectedRhombusCount: number;
  mustIncludeLabels: string[];
  mustNotIncludeLabels: string[];
}

export interface ExtractionScore {
  total: number;
  labelRecall: number;
  nodeCountScore: number;
  edgeCountScore: number;
  rhombusScore: number;
  forbiddenPenalty: number;
  matchedLabels: string[];
  missingLabels: string[];
  forbiddenHits: string[];
}

function labelMatch(actualNorm: string, refNorm: string): boolean {
  if (!actualNorm || !refNorm) return false;
  if (actualNorm === refNorm) return true;
  if (actualNorm.includes(refNorm) || refNorm.includes(actualNorm)) return true;
  const a = fold(actualNorm);
  const r = fold(refNorm);
  return a.includes(r) || r.includes(a);
}

export function scoreExtraction(
  graph: ImportGraph,
  reference: ExtractionReference
): ExtractionScore {
  const actualLabels = graph.nodes.map((n) => n.label.trim()).filter(Boolean);
  const actualNorm = actualLabels.map(normalizeLabel);

  const matchedLabels: string[] = [];
  const missingLabels: string[] = [];

  for (const ref of reference.mustIncludeLabels) {
    const refNorm = normalizeLabel(ref);
    const hit = actualNorm.some((a) => labelMatch(a, refNorm));
    if (hit) matchedLabels.push(ref);
    else missingLabels.push(ref);
  }

  const labelRecall =
    reference.mustIncludeLabels.length === 0
      ? 1
      : matchedLabels.length / reference.mustIncludeLabels.length;

  const nodeCountScore = Math.max(
    0,
    1 - Math.abs(graph.nodes.length - reference.expectedNodeCount) / reference.expectedNodeCount
  );
  const edgeCountScore = Math.max(
    0,
    1 - Math.abs(graph.edges.length - reference.expectedEdgeCount) / reference.expectedEdgeCount
  );

  const rhombusCount = graph.nodes.filter((n) => n.shape === "rhombus").length;
  const rhombusScore =
    reference.expectedRhombusCount === 0
      ? 1
      : Math.min(1, rhombusCount / reference.expectedRhombusCount);

  const forbiddenHits: string[] = [];
  for (const bad of reference.mustNotIncludeLabels) {
    const badNorm = normalizeLabel(bad);
    if (actualNorm.some((a) => a.includes(badNorm) || badNorm.includes(a))) {
      forbiddenHits.push(bad);
    }
  }
  const forbiddenPenalty = forbiddenHits.length > 0 ? 0.15 * forbiddenHits.length : 0;

  const total = Math.max(
    0,
    Math.min(
      1,
      labelRecall * 0.55 +
        nodeCountScore * 0.15 +
        edgeCountScore * 0.15 +
        rhombusScore * 0.15 -
        forbiddenPenalty
    )
  );

  return {
    total,
    labelRecall,
    nodeCountScore,
    edgeCountScore,
    rhombusScore,
    forbiddenPenalty,
    matchedLabels,
    missingLabels,
    forbiddenHits,
  };
}
