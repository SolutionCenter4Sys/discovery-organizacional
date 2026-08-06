/**
 * Tipos de fidelidade e validação topológica — domínio puro de import visual.
 * Sem React, sem DB, sem fetch.
 */
import type { ImportGraph } from "../types";

export type TopologyIssueCode =
  | "START_HAS_INCOMING"
  | "END_HAS_OUTGOING"
  | "DECISION_WRONG_OUT_DEGREE"
  | "ORPHAN_NODE"
  | "CYCLE_DETECTED"
  | "EMPTY_GRAPH"
  | "COUNT_MISMATCH";

export interface TopologyIssue {
  code: TopologyIssueCode;
  severity: "error" | "warning";
  message: string;
  nodeId?: string;
}

export interface TopologyValidationResult {
  ok: boolean;
  errors: TopologyIssue[];
  warnings: TopologyIssue[];
}

export interface ValidateTopologyOptions {
  expectedNodeCount?: number;
  expectedEdgeCount?: number;
}

export interface FixtureEdgePair {
  sourceLabel: string;
  targetLabel: string;
}

export interface FixtureCompareMetrics {
  nodeCountExpected: number;
  nodeCountActual: number;
  nodeCountMatch: boolean;
  matchedNodeCount: number;
  unmatchedGoldenLabels: string[];
  unmatchedActualLabels: string[];
  edgeTruePositives: number;
  edgeFalsePositives: number;
  edgeFalseNegatives: number;
  edgePrecision: number;
  edgeRecall: number;
  edgeF1: number;
  typeMatches: number;
  typeMismatches: number;
  typeAccuracy: number;
  branchLabelEligible: number;
  branchLabelMatches: number;
  branchLabelAccuracy: number;
  commentCoverageEligible: number;
  commentCoverageMatches: number;
  commentCoverageRatio: number;
}

export interface FixtureCompareResult {
  pass: boolean;
  metrics: FixtureCompareMetrics;
  failures: string[];
}

export interface CompareFixtureOptions {
  edgeF1Threshold?: number;
  typeAccuracyThreshold?: number;
  branchLabelAccuracyThreshold?: number;
  commentCoverageThreshold?: number;
}

export interface GoldenAnnotationRef {
  nodeLabel: string;
  minCount: number;
}

export interface GoldenFixtureMeta {
  version: 1;
  sourceFile: string;
  flowName?: string;
  curatedAt: string;
  curatedBy?: string;
  notes?: string;
  annotationsRef?: GoldenAnnotationRef[];
}

export interface GoldenFixture extends ImportGraph {
  meta: GoldenFixtureMeta;
}
