import { describe, expect, it } from "vitest";
import type { ImportGraph } from "../types";
import {
  THRESHOLD,
  computeParserConfidence,
  shouldFallbackVision,
} from "./svg-confidence";

function graph(partial: Partial<ImportGraph>): ImportGraph {
  return {
    nodes: partial.nodes ?? [],
    edges: partial.edges ?? [],
    method: "svg-parser",
    warnings: partial.warnings,
  };
}

describe("svg-confidence", () => {
  it("THRESHOLD é 0.8", () => {
    expect(THRESHOLD).toBe(0.8);
  });

  it("score 0.75 aciona fallback", () => {
    const g = graph({
      nodes: [
        { id: "1", label: "A", shape: "rectangle" },
        { id: "2", label: "B", shape: "unknown" },
      ],
      edges: [],
    });
    const conf = computeParserConfidence(g, 0, 0);
    expect(conf.score).toBeLessThan(0.8);
    expect(shouldFallbackVision(conf)).toBe(true);
  });

  it("score alto sem críticas não aciona fallback", () => {
    const g = graph({
      nodes: [
        { id: "1", label: "A", shape: "rectangle" },
        { id: "2", label: "B", shape: "ellipse" },
      ],
      edges: [{ id: "e1", source: "1", target: "2" }],
    });
    const conf = computeParserConfidence(g, 1, 1);
    expect(conf.score).toBeGreaterThanOrEqual(0.8);
    expect(conf.criticalFallback).toBe(false);
    expect(shouldFallbackVision(conf)).toBe(false);
  });

  it("0 nós é criticalFallback", () => {
    const conf = computeParserConfidence(graph({}), 0, 0);
    expect(conf.criticalFallback).toBe(true);
    expect(shouldFallbackVision(conf)).toBe(true);
  });

  it("2 nós e 0 edges é criticalFallback", () => {
    const g = graph({
      nodes: [
        { id: "1", label: "A", shape: "rectangle" },
        { id: "2", label: "B", shape: "rectangle" },
      ],
    });
    const conf = computeParserConfidence(g, 0, 0);
    expect(conf.criticalFallback).toBe(true);
  });

  it(">50% unknown é criticalFallback", () => {
    const g = graph({
      nodes: [
        { id: "1", label: "A", shape: "rectangle" },
        { id: "2", label: "B", shape: "unknown" },
        { id: "3", label: "C", shape: "unknown" },
      ],
      edges: [{ id: "e1", source: "1", target: "2" }],
    });
    const conf = computeParserConfidence(g, 1, 1);
    expect(conf.criticalFallback).toBe(true);
  });
});
