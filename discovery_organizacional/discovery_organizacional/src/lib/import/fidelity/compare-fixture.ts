import type { ImportGraph } from "../types";
import { graphToReactFlow } from "../normalize/graph-to-reactflow";
import { normalizeBranchLabel } from "../normalize/branch-label";
import { normalizeLabel } from "./normalize-label";
import type {
  CompareFixtureOptions,
  FixtureCompareMetrics,
  FixtureCompareResult,
  GoldenFixture,
} from "./types";

export function computeEdgeF1(
  goldenKeys: Set<string>,
  actualKeys: Set<string>
): {
  truePositives: number;
  falsePositives: number;
  falseNegatives: number;
  precision: number;
  recall: number;
  f1: number;
} {
  let truePositives = 0;
  for (const key of goldenKeys) {
    if (actualKeys.has(key)) truePositives++;
  }
  const falsePositives = [...actualKeys].filter((k) => !goldenKeys.has(k)).length;
  const falseNegatives = [...goldenKeys].filter((k) => !actualKeys.has(k)).length;

  const precision =
    truePositives + falsePositives === 0
      ? 1
      : truePositives / (truePositives + falsePositives);
  const recall =
    truePositives + falseNegatives === 0
      ? 1
      : truePositives / (truePositives + falseNegatives);
  const f1 =
    precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall);

  return {
    truePositives,
    falsePositives,
    falseNegatives,
    precision,
    recall,
    f1,
  };
}

function buildLabelMap(graph: ImportGraph): {
  byLabel: Map<string, ImportGraph["nodes"][number]>;
  collisions: boolean;
} {
  const byLabel = new Map<string, ImportGraph["nodes"][number]>();
  let collisions = false;
  for (const node of graph.nodes) {
    const key = normalizeLabel(node.label);
    if (byLabel.has(key)) {
      collisions = true;
    } else {
      byLabel.set(key, node);
    }
  }
  return { byLabel, collisions };
}

function buildEdgeKeys(
  graph: ImportGraph,
  labelByNodeId: Map<string, string>
): Set<string> {
  const keys = new Set<string>();
  const nodeIds = new Set(graph.nodes.map((n) => n.id));
  for (const edge of graph.edges) {
    if (!nodeIds.has(edge.source) || !nodeIds.has(edge.target)) continue;
    const src = labelByNodeId.get(edge.source);
    const tgt = labelByNodeId.get(edge.target);
    if (!src || !tgt) continue;
    keys.add(`${src}→${tgt}`);
  }
  return keys;
}

function computeTypeAccuracy(
  actual: ImportGraph,
  golden: ImportGraph,
  matchedPairs: Array<{ actualId: string; goldenId: string }>
): { typeMatches: number; typeMismatches: number; typeAccuracy: number } {
  const actualRf = graphToReactFlow(actual).json;
  const goldenRf = graphToReactFlow(golden).json;

  const actualTypeByLabel = new Map<string, string>();
  for (const node of actualRf.nodes) {
    actualTypeByLabel.set(normalizeLabel(node.data.label), node.type);
  }
  const goldenTypeByLabel = new Map<string, string>();
  for (const node of goldenRf.nodes) {
    goldenTypeByLabel.set(normalizeLabel(node.data.label), node.type);
  }

  let typeMatches = 0;
  let typeMismatches = 0;
  for (const { actualId, goldenId } of matchedPairs) {
    const actualNode = actual.nodes.find((n) => n.id === actualId);
    const goldenNode = golden.nodes.find((n) => n.id === goldenId);
    if (!actualNode || !goldenNode) continue;
    const actualType = actualTypeByLabel.get(normalizeLabel(actualNode.label));
    const goldenType = goldenTypeByLabel.get(normalizeLabel(goldenNode.label));
    if (actualType === goldenType) {
      typeMatches++;
    } else {
      typeMismatches++;
    }
  }

  const matchedCount = matchedPairs.length;
  const typeAccuracy = matchedCount === 0 ? 0 : typeMatches / matchedCount;

  return { typeMatches, typeMismatches, typeAccuracy };
}

function computeBranchLabelAccuracy(
  actual: ImportGraph,
  golden: ImportGraph,
  matchedPairs: Array<{ actualId: string; goldenId: string }>
): {
  branchLabelEligible: number;
  branchLabelMatches: number;
  branchLabelAccuracy: number;
} {
  const goldenToActual = new Map(
    matchedPairs.map((p) => [p.goldenId, p.actualId])
  );

  let branchLabelEligible = 0;
  let branchLabelMatches = 0;

  for (const goldenEdge of golden.edges) {
    const goldenLabel = normalizeBranchLabel(goldenEdge.label);
    if (!goldenLabel) continue;

    const actualSource = goldenToActual.get(goldenEdge.source);
    const actualTarget = goldenToActual.get(goldenEdge.target);
    if (!actualSource || !actualTarget) continue;

    branchLabelEligible++;

    const actualEdge = actual.edges.find(
      (e) => e.source === actualSource && e.target === actualTarget
    );
    if (!actualEdge) continue;

    const actualLabel = normalizeBranchLabel(actualEdge.label);
    if (actualLabel === goldenLabel) {
      branchLabelMatches++;
    }
  }

  const branchLabelAccuracy =
    branchLabelEligible === 0 ? 1 : branchLabelMatches / branchLabelEligible;

  return { branchLabelEligible, branchLabelMatches, branchLabelAccuracy };
}

function computeCommentCoverage(
  golden: ImportGraph | GoldenFixture,
  persistedComments?: Array<{ node_id: string | null }>
): {
  commentCoverageEligible: number;
  commentCoverageMatches: number;
  commentCoverageRatio: number;
} {
  if (persistedComments === undefined) {
    return {
      commentCoverageEligible: 0,
      commentCoverageMatches: 0,
      commentCoverageRatio: 1,
    };
  }

  const annotationsRef =
    "meta" in golden && golden.meta?.annotationsRef?.length
      ? golden.meta.annotationsRef
      : undefined;

  if (!annotationsRef || annotationsRef.length === 0) {
    return {
      commentCoverageEligible: 0,
      commentCoverageMatches: 0,
      commentCoverageRatio: 1,
    };
  }

  if (!persistedComments) {
    return {
      commentCoverageEligible: 0,
      commentCoverageMatches: 0,
      commentCoverageRatio: 1,
    };
  }

  const goldenLabelToId = new Map(
    golden.nodes.map((n) => [normalizeLabel(n.label), n.id])
  );

  const countByNodeId = new Map<string, number>();
  for (const comment of persistedComments ?? []) {
    if (!comment.node_id) continue;
    countByNodeId.set(
      comment.node_id,
      (countByNodeId.get(comment.node_id) ?? 0) + 1
    );
  }

  let commentCoverageEligible = 0;
  let commentCoverageMatches = 0;

  for (const ref of annotationsRef) {
    const nodeId = goldenLabelToId.get(normalizeLabel(ref.nodeLabel));
    if (!nodeId) continue;

    commentCoverageEligible++;
    const count = countByNodeId.get(nodeId) ?? 0;
    if (count >= ref.minCount) {
      commentCoverageMatches++;
    }
  }

  const commentCoverageRatio =
    commentCoverageEligible === 0
      ? 1
      : commentCoverageMatches / commentCoverageEligible;

  return {
    commentCoverageEligible,
    commentCoverageMatches,
    commentCoverageRatio,
  };
}

/**
 * Compara grafo extraído vs golden curado (VAL-02, FID-01, FID-02).
 */
export function compareFixture(
  actual: ImportGraph,
  golden: ImportGraph | GoldenFixture,
  options?: CompareFixtureOptions,
  persistedComments?: Array<{ node_id: string | null }>
): FixtureCompareResult {
  const edgeF1Threshold = options?.edgeF1Threshold ?? 0.8;
  const typeAccuracyThreshold = options?.typeAccuracyThreshold ?? 1.0;
  const branchLabelAccuracyThreshold =
    options?.branchLabelAccuracyThreshold ?? 1.0;
  const commentCoverageThreshold = options?.commentCoverageThreshold ?? 1.0;

  const failures: string[] = [];
  const nodeCountExpected = golden.nodes.length;
  const nodeCountActual = actual.nodes.length;
  const nodeCountMatch = nodeCountActual === nodeCountExpected;

  if (!nodeCountMatch) {
    failures.push(
      `Contagem de nós diverge: esperado ${nodeCountExpected}, obtido ${nodeCountActual}`
    );
  }

  const actualLabels = buildLabelMap(actual);
  const goldenLabels = buildLabelMap(golden);

  const unmatchedGoldenLabels: string[] = [];
  const unmatchedActualLabels: string[] = [];
  const matchedPairs: Array<{ actualId: string; goldenId: string }> = [];

  for (const [label, goldenNode] of goldenLabels.byLabel) {
    const actualNode = actualLabels.byLabel.get(label);
    if (actualNode) {
      matchedPairs.push({ actualId: actualNode.id, goldenId: goldenNode.id });
    } else {
      unmatchedGoldenLabels.push(goldenNode.label);
    }
  }

  for (const [label, actualNode] of actualLabels.byLabel) {
    if (!goldenLabels.byLabel.has(label)) {
      unmatchedActualLabels.push(actualNode.label);
    }
  }

  const actualLabelById = new Map(
    actual.nodes.map((n) => [n.id, normalizeLabel(n.label)])
  );
  const goldenLabelById = new Map(
    golden.nodes.map((n) => [n.id, normalizeLabel(n.label)])
  );

  const actualEdgeKeys = buildEdgeKeys(actual, actualLabelById);
  const goldenEdgeKeys = buildEdgeKeys(golden, goldenLabelById);
  const edgeStats = computeEdgeF1(goldenEdgeKeys, actualEdgeKeys);

  if (edgeStats.f1 < edgeF1Threshold) {
    failures.push(
      `Edge F1 abaixo do threshold: ${edgeStats.f1.toFixed(2)} < ${edgeF1Threshold}`
    );
  }

  const { typeMatches, typeMismatches, typeAccuracy } = computeTypeAccuracy(
    actual,
    golden,
    matchedPairs
  );

  const {
    branchLabelEligible,
    branchLabelMatches,
    branchLabelAccuracy,
  } = computeBranchLabelAccuracy(actual, golden, matchedPairs);

  if (typeAccuracy < typeAccuracyThreshold) {
    failures.push(
      `Type accuracy abaixo do threshold: ${typeAccuracy.toFixed(2)} < ${typeAccuracyThreshold}`
    );
  }

  if (
    branchLabelEligible > 0 &&
    branchLabelAccuracy < branchLabelAccuracyThreshold
  ) {
    failures.push(
      `Branch label accuracy abaixo do threshold: ${branchLabelAccuracy.toFixed(2)} < ${branchLabelAccuracyThreshold}`
    );
  }

  if (unmatchedGoldenLabels.length > 0) {
    failures.push(
      `Nós do golden sem par no actual: ${unmatchedGoldenLabels.join(", ")}`
    );
  }

  const {
    commentCoverageEligible,
    commentCoverageMatches,
    commentCoverageRatio,
  } = computeCommentCoverage(golden, persistedComments);

  if (
    commentCoverageEligible > 0 &&
    commentCoverageRatio < commentCoverageThreshold
  ) {
    failures.push(
      `Cobertura de comentários abaixo do threshold: ${commentCoverageRatio.toFixed(2)} < ${commentCoverageThreshold}`
    );
  }

  const metrics: FixtureCompareMetrics = {
    nodeCountExpected,
    nodeCountActual,
    nodeCountMatch,
    matchedNodeCount: matchedPairs.length,
    unmatchedGoldenLabels,
    unmatchedActualLabels,
    edgeTruePositives: edgeStats.truePositives,
    edgeFalsePositives: edgeStats.falsePositives,
    edgeFalseNegatives: edgeStats.falseNegatives,
    edgePrecision: edgeStats.precision,
    edgeRecall: edgeStats.recall,
    edgeF1: edgeStats.f1,
    typeMatches,
    typeMismatches,
    typeAccuracy,
    branchLabelEligible,
    branchLabelMatches,
    branchLabelAccuracy,
    commentCoverageEligible,
    commentCoverageMatches,
    commentCoverageRatio,
  };

  const pass =
    nodeCountMatch &&
    edgeStats.f1 >= edgeF1Threshold &&
    typeAccuracy >= typeAccuracyThreshold &&
    (branchLabelEligible === 0 ||
      branchLabelAccuracy >= branchLabelAccuracyThreshold) &&
    (commentCoverageEligible === 0 ||
      commentCoverageRatio >= commentCoverageThreshold) &&
    unmatchedGoldenLabels.length === 0 &&
    unmatchedActualLabels.length === 0;

  return { pass, metrics, failures };
}

export function assertFixturePass(
  actual: ImportGraph,
  golden: ImportGraph | GoldenFixture,
  options?: CompareFixtureOptions
): void {
  const result = compareFixture(actual, golden, options);
  if (!result.pass) {
    throw new Error(result.failures.join("\n"));
  }
}
