import { describe, expect, it } from "vitest";
import mockLlm from "../__fixtures__/vision-llm-response-mock.json";
import type { ImportGraph } from "../types";
import type { VisionGraphLlmOutput } from "./vision-schema";
import {
  appendMissingLabelWarnings,
  appendMultiPageWarning,
  llmOutputToImportGraph,
} from "./post-process";

const fixture = mockLlm as VisionGraphLlmOutput;

describe("llmOutputToImportGraph", () => {
  it('define method "vision"', () => {
    const graph = llmOutputToImportGraph(fixture);
    expect(graph.method).toBe("vision");
  });

  it("omite bbox quando LLM retorna null", () => {
    const graph = llmOutputToImportGraph(fixture);
    const sticky = graph.nodes.find((n) => n.id === "n-sticky");
    expect(sticky).toBeDefined();
    expect(sticky).not.toHaveProperty("bbox");
  });

  it("preserva bbox quando LLM retorna coordenadas", () => {
    const graph = llmOutputToImportGraph(fixture);
    const start = graph.nodes.find((n) => n.id === "n-start");
    expect(start?.bbox).toEqual({ x: 40, y: 120, width: 80, height: 48 });
  });

  it("omite label e style em edges quando LLM retorna null", () => {
    const graph = llmOutputToImportGraph(fixture);
    const edge = graph.edges.find((e) => e.id === "e-start-rect");
    expect(edge).toBeDefined();
    expect(edge).not.toHaveProperty("label");
    expect(edge?.style).toBe("solid");
  });

  it("preserva style dashed quando LLM retorna dashed", () => {
    const graph = llmOutputToImportGraph(fixture);
    const edge = graph.edges.find((e) => e.id === "e-rhombus-sticky");
    expect(edge?.style).toBe("dashed");
  });

  it("gera warning EXT-05 para nó com label vazio", () => {
    const graph = llmOutputToImportGraph(fixture);
    expect(graph.warnings).toContain(
      "Nó n-sticky: label não identificado na imagem"
    );
  });

  it("não altera nodes.length após warnings de label", () => {
    const graph = llmOutputToImportGraph(fixture);
    expect(graph.nodes.length).toBe(fixture.nodes.length);
  });

  it("adiciona warning multi-página quando pageCount > 1", () => {
    const graph = llmOutputToImportGraph(fixture, { pageCount: 3 });
    expect(graph.warnings?.some((w) => w.includes("apenas a página 1 foi processada"))).toBe(
      true
    );
    expect(graph.warnings?.some((w) => w.includes("PDF com 3 páginas"))).toBe(true);
  });
});

describe("appendMissingLabelWarnings", () => {
  it('label whitespace-only vira "" com warning individual', () => {
    const graph: ImportGraph = {
      nodes: [
        { id: "n1", label: "   ", shape: "rectangle" },
        { id: "n2", label: "OK", shape: "rectangle" },
      ],
      edges: [],
    };
    appendMissingLabelWarnings(graph);
    expect(graph.nodes[0].label).toBe("");
    expect(graph.warnings).toContain("Nó n1: label não identificado na imagem");
    expect(graph.nodes.length).toBe(2);
  });

  it("usa string exata para id n1", () => {
    const graph: ImportGraph = {
      nodes: [{ id: "n1", label: "", shape: "sticky" }],
      edges: [],
    };
    appendMissingLabelWarnings(graph);
    expect(graph.warnings).toContain("Nó n1: label não identificado na imagem");
  });
});

describe("appendMultiPageWarning", () => {
  it("não adiciona warning para pageCount 1", () => {
    const graph: ImportGraph = { nodes: [], edges: [], warnings: [] };
    appendMultiPageWarning(graph, 1);
    expect(graph.warnings).toHaveLength(0);
  });

  it("adiciona warning pt-BR para pageCount 3", () => {
    const graph: ImportGraph = { nodes: [], edges: [], warnings: [] };
    appendMultiPageWarning(graph, 3);
    expect(graph.warnings).toContain(
      "PDF com 3 páginas: apenas a página 1 foi processada; páginas extras foram ignoradas."
    );
  });
});
