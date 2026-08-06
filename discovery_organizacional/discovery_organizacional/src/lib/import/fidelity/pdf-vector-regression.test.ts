import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import manifest from "../__fixtures__/pdf-vector-regression.manifest.json";
import { extractPdfVectorGraph } from "../extractors/pdf-vector";
import { validateTopology } from "./validate-topology";
import { listAvailablePdfFixtures, resolvePdfFixturePath } from "./resolve-pdf-fixture-path";

interface RegressionFixture {
  id: string;
  fileName: string;
  minNodes: number;
  minEdges: number;
  minLabeledNodes: number;
  preferredMethod: string | null;
  mustHaveLabels: string[];
}

const fixtures = (manifest as { fixtures: RegressionFixture[] }).fixtures;
const available = listAvailablePdfFixtures(fixtures.map((f) => f.fileName));
const hasAnyPdf = available.length > 0;

function labelIncludes(graphLabels: string[], needle: string): boolean {
  const n = needle.toLowerCase();
  return graphLabels.some((l) => l.toLowerCase().includes(n));
}

describe.skipIf(!hasAnyPdf)("pdf-vector-regression — extractPdfVectorGraph", () => {
  for (const spec of fixtures) {
    const path = resolvePdfFixturePath(spec.fileName);
    if (!path) continue;

    it(
      `${spec.id}: ≥${spec.minNodes} nós, ≥${spec.minEdges} arestas`,
      async () => {
        const buffer = readFileSync(path);
        const result = await extractPdfVectorGraph(buffer);
        expect(result.ok, result.error).toBe(true);

        const graph = result.graph!;
        const topology = validateTopology(graph);
        expect(topology.ok).toBe(true);

        expect(graph.nodes.length).toBeGreaterThanOrEqual(spec.minNodes);
        expect(graph.edges.length).toBeGreaterThanOrEqual(spec.minEdges);

        const labeled = graph.nodes.filter((n) => n.label.trim().length >= 3);
        expect(labeled.length).toBeGreaterThanOrEqual(spec.minLabeledNodes);

        const labels = graph.nodes.map((n) => n.label);
        for (const needle of spec.mustHaveLabels) {
          expect(labelIncludes(labels, needle), `label ausente: ${needle}`).toBe(
            true
          );
        }

        if (spec.preferredMethod) {
          expect(graph.method).toBe(spec.preferredMethod);
        }
      },
      60_000
    );
  }
});

describe("pdf-vector-regression — pré-requisitos", () => {
  it.skipIf(hasAnyPdf)(
    "nenhum PDF encontrado — copie para src/lib/import/__fixtures__/pdfs/ ou defina IMPORT_FIXTURE_PDFS_DIR",
    () => {
      expect(available.length).toBe(0);
    }
  );

  it("manifest lista 4 fixtures Miro", () => {
    expect(fixtures).toHaveLength(4);
  });
});
