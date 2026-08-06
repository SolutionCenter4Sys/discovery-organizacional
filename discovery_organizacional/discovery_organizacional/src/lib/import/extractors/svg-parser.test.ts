import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("cheerio", () => ({
  load: (wrapped: string) => {
    const inner = wrapped.replace(/^<div>/, "").replace(/<\/div>$/, "");
    const text = inner
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    return () => ({
      text: () => text,
    });
  },
}));

import { parseMiroSvg, parseMiroSvgWithStats } from "./svg-parser";

const fixture = (name: string) =>
  readFileSync(join(__dirname, "../__fixtures__/svg", name));

describe("parseMiroSvg", () => {
  it("diagram-format-basic produz nós e arestas", () => {
    const graph = parseMiroSvg(fixture("diagram-format-basic.svg"));
    expect(graph.method).toBe("svg-parser");
    expect(graph.nodes.length).toBeGreaterThanOrEqual(2);
    expect(graph.edges.length).toBeGreaterThanOrEqual(1);
    for (const node of graph.nodes) {
      expect(node).toHaveProperty("shape");
      expect(node).not.toHaveProperty("type");
    }
  });

  it("foreign-object-dense-card popula responsavel e systems", () => {
    const graph = parseMiroSvg(fixture("foreign-object-dense-card.svg"));
    const card = graph.nodes[0];
    expect(card?.shape).toBe("card");
    expect(card?.responsavel).toBe("Maria Santos");
    expect(card?.systems).toEqual(["SAP", "Excel"]);
  });

  it("flatten-paths-only produz nós via heurística", () => {
    const graph = parseMiroSvg(fixture("flatten-paths-only.svg"));
    expect(graph.nodes.length).toBeGreaterThan(0);
  });

  it("diagram-format-decision inclui edge dashed", () => {
    const graph = parseMiroSvg(fixture("diagram-format-decision.svg"));
    expect(graph.edges.some((e) => e.style === "dashed")).toBe(true);
  });

  it("ambiguous-connector emite warning ambíguo", () => {
    const graph = parseMiroSvg(fixture("ambiguous-connector.svg"));
    expect(
      graph.warnings?.some((w) => /ambíguo/i.test(w)) ?? false
    ).toBe(true);
  });

  it("no-markers-decor não cria arestas com marker", () => {
    const stats = parseMiroSvgWithStats(fixture("no-markers-decor.svg"));
    expect(stats.graph.edges.length).toBe(0);
    expect(stats.attemptedConnectors).toBe(0);
  });
});
