import { describe, expect, it } from "vitest";
import sampleGraph from "./__fixtures__/sample-import-graph.json";
import type { ImportAnnotation, ImportGraph, ImportNodeShape } from "./types";
import type { ImportAnnotationKind as BarrelAnnotationKind } from "./index";

/** Garante que types.ts existe em runtime (RED até Task 2). */
async function loadTypesModule() {
  return import("./types");
}

const REQUIRED_SHAPES: ImportNodeShape[] = [
  "rectangle",
  "sticky",
  "rhombus",
  "ellipse",
];

function asImportGraph(data: unknown): ImportGraph {
  return data as ImportGraph;
}

describe("ImportGraph contrato estrutural", () => {
  const graph = asImportGraph(sampleGraph);

  it("módulo types.ts resolve em runtime", async () => {
    await expect(loadTypesModule()).resolves.toBeDefined();
  });

  it("carrega fixture JSON como ImportGraph", () => {
    expect(graph.nodes).toHaveLength(5);
    expect(graph.edges).toHaveLength(4);
    expect(graph.method).toBe("mock");
  });

  it("garante ids únicos nos nós", () => {
    const ids = graph.nodes.map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("referencia apenas nós existentes nas arestas", () => {
    const nodeIds = new Set(graph.nodes.map((n) => n.id));
    for (const edge of graph.edges) {
      expect(nodeIds.has(edge.source)).toBe(true);
      expect(nodeIds.has(edge.target)).toBe(true);
    }
  });

  it("contém shapes obrigatórios: rectangle, sticky, rhombus, ellipse (2 nós)", () => {
    const shapes = graph.nodes.map((n) => n.shape);
    for (const shape of REQUIRED_SHAPES) {
      expect(shapes).toContain(shape);
    }
    expect(shapes.filter((s) => s === "ellipse")).toHaveLength(2);
  });

  it("contém nó rectangle com label Aprovado? (anti-falso-positivo GRPH-03)", () => {
    const rect = graph.nodes.find((n) => n.shape === "rectangle");
    expect(rect?.label).toBe("Aprovado?");
  });

  it("contém aresta com style dashed", () => {
    const dashed = graph.edges.filter((e) => e.style === "dashed");
    expect(dashed.length).toBeGreaterThanOrEqual(1);
  });

  it("ellipse start tem in-degree 0 e ellipse end tem out-degree 0", () => {
    const inDegree = new Map<string, number>();
    const outDegree = new Map<string, number>();
    for (const node of graph.nodes) {
      inDegree.set(node.id, 0);
      outDegree.set(node.id, 0);
    }
    for (const edge of graph.edges) {
      inDegree.set(edge.target, (inDegree.get(edge.target) ?? 0) + 1);
      outDegree.set(edge.source, (outDegree.get(edge.source) ?? 0) + 1);
    }

    const ellipses = graph.nodes.filter((n) => n.shape === "ellipse");
    const start = ellipses.find((n) => (inDegree.get(n.id) ?? 0) === 0);
    const end = ellipses.find((n) => (outDegree.get(n.id) ?? 0) === 0);
    expect(start).toBeDefined();
    expect(end).toBeDefined();
    expect(start?.id).not.toBe(end?.id);
  });
});

describe("ImportAnnotation contrato", () => {
  it("ImportAnnotation e ImportAnnotationKind importáveis via barrel", () => {
    const kind: BarrelAnnotationKind = "contextual";
    const annotation: ImportAnnotation = { text: "Nota contextual", kind };
    expect(annotation.kind).toBe("contextual");
    expect(annotation.attachToNodeId).toBeUndefined();
  });

  it("ImportGraph sem annotations continua válido (backward-compat)", () => {
    const graph = asImportGraph(sampleGraph);
    expect(graph.annotations).toBeUndefined();
  });
});
