import { describe, expect, it } from "vitest";
import type { ImportGraph } from "../types";
import { computePdfVectorConfidence, shouldFallbackPdfVision } from "./pdf-confidence";

function graph(nodes: number, edges: number, labels?: string[]): ImportGraph {
  return {
    nodes: Array.from({ length: nodes }, (_, i) => ({
      id: `n${i}`,
      label: labels?.[i] ?? `Nó ${i}`,
      shape: "rectangle" as const,
    })),
    edges: Array.from({ length: edges }, (_, i) => ({
      id: `e${i}`,
      source: `n0`,
      target: `n${Math.min(i + 1, nodes - 1)}`,
    })),
  };
}

describe("computePdfVectorConfidence", () => {
  it("aceita grafo denso com conectores resolvidos", () => {
    const g: ImportGraph = {
      nodes: Array.from({ length: 15 }, (_, i) => ({
        id: `n${i}`,
        label: `Nó ${i}`,
        shape: "rectangle" as const,
      })),
      edges: Array.from({ length: 12 }, (_, i) => ({
        id: `e${i}`,
        source: `n${i}`,
        target: `n${i + 1}`,
      })),
    };
    const conf = computePdfVectorConfidence(g, 15, 120);
    expect(conf.criticalFallback).toBe(false);
    expect(shouldFallbackPdfVision(conf)).toBe(false);
  });

  it("força fallback quando poucos nós vs muitos textos", () => {
    const g = graph(2, 1);
    const conf = computePdfVectorConfidence(g, 60, 180);
    expect(conf.criticalFallback).toBe(true);
    expect(shouldFallbackPdfVision(conf)).toBe(true);
  });

  it("força fallback quando >30% nós são citações longas", () => {
    const longQuote = "A".repeat(150);
    const g = graph(3, 2, ["Ok", longQuote, longQuote]);
    const conf = computePdfVectorConfidence(g, 10, 20);
    expect(conf.criticalFallback).toBe(true);
  });
});
