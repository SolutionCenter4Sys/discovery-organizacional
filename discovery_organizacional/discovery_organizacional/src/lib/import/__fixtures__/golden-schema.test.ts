import { describe, expect, it } from "vitest";
import golden from "./003-negocios-account-plan.golden.json";
import type { ImportGraph } from "../types";
import type { GoldenFixture } from "../fidelity/types";
import { normalizeLabel } from "../fidelity/normalize-label";

function asGolden(data: unknown): GoldenFixture {
  return data as GoldenFixture;
}

function asImportGraph(data: unknown): ImportGraph {
  return data as ImportGraph;
}

describe("003-negocios-account-plan.golden.json — schema estrutural", () => {
  const fixture = asGolden(golden);

  it("meta.version === 1 e sourceFile presente", () => {
    expect(fixture.meta.version).toBe(1);
    expect(fixture.meta.sourceFile).toBe("003 Negócios 1.pdf");
  });

  it("contém >=17 nós de fluxo (PDF real após dedup)", () => {
    expect(fixture.nodes.length).toBeGreaterThanOrEqual(17);
  });

  it("garante ids únicos nos nós", () => {
    const ids = fixture.nodes.map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("referencia apenas nós existentes nas arestas", () => {
    const nodeIds = new Set(fixture.nodes.map((n) => n.id));
    for (const edge of fixture.edges) {
      expect(nodeIds.has(edge.source)).toBe(true);
      expect(nodeIds.has(edge.target)).toBe(true);
    }
  });

  it("labels únicos após normalizeLabel", () => {
    const graph = asImportGraph(golden);
    const normalized = graph.nodes.map((n) => normalizeLabel(n.label));
    expect(new Set(normalized).size).toBe(normalized.length);
  });

  it("nós usam prefixo g-", () => {
    for (const node of fixture.nodes) {
      expect(node.id.startsWith("g-")).toBe(true);
    }
  });
});
