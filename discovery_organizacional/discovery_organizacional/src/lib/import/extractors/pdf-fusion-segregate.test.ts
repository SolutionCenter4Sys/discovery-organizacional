import { describe, expect, it } from "vitest";
import type { ImportAnnotation, ImportGraph } from "../types";
import fixture from "../__fixtures__/pdf-fusion-segregate-spans.json";
import type { PdfTextSpan } from "./pdf-pymupdf-spans";
import {
  dropSpuriousNodes,
  fuseLabelsByText,
} from "./pdf-fusion-merge";
import {
  inferAnnotationKind,
  isAnnotationText,
  segregateContextualTexts,
} from "./pdf-fusion-segregate";

function span(text: string, x: number, y: number, w = 10, h = 1.4): PdfTextSpan {
  return { x, y, x1: x + w, y1: y + h, text };
}

describe("ImportAnnotation disponível via types.ts", () => {
  it("ImportAnnotation disponível via types.ts", () => {
    const ann: ImportAnnotation = { text: "x", kind: "contextual" };
    expect(ann.kind).toBe("contextual");
  });
});

describe("isAnnotationText", () => {
  it("classifica aspas, bullets e textos longos como contextual", () => {
    expect(isAnnotationText('"Citação..."')).toBe(true);
    expect(isAnnotationText("• item bullet")).toBe(true);
    expect(isAnnotationText("x".repeat(60))).toBe(true);
    expect(isAnnotationText("SLA 24h")).toBe(true);
  });

  it("não classifica título curto de card", () => {
    expect(isAnnotationText("Account Plan")).toBe(false);
    expect(isAnnotationText("Ações de Plano de Conta")).toBe(false);
  });
});

describe("inferAnnotationKind", () => {
  it("retorna contextual para qualquer texto", () => {
    expect(inferAnnotationKind('"citação"')).toBe("contextual");
    expect(inferAnnotationKind("• bullet")).toBe("contextual");
  });
});

describe("segregateContextualTexts", () => {
  it("extrai citação dentro de bbox para annotations e remove nó espúrio", () => {
    const spans = fixture.spans as PdfTextSpan[];
    const graph = structuredClone(fixture.graph) as ImportGraph;
    const { graph: out, warnings } = segregateContextualTexts(graph, spans);

    expect(out.annotations?.length).toBeGreaterThanOrEqual(1);
    expect(out.annotations?.some((a) => a.text.includes("Citação"))).toBe(true);
    expect(out.nodes.some((n) => n.label.startsWith('"'))).toBe(false);
    expect(out.nodes.some((n) => n.id === "spurious")).toBe(false);
    expect(warnings.some((w) => w.includes("Segregação"))).toBe(true);
  });

  it("preserva shape rhombus vazio após segregação (IMP-04)", () => {
    const graph: ImportGraph = {
      nodes: [
        {
          id: "card",
          label: "Account Plan",
          shape: "rectangle",
          bbox: { x: 10, y: 10, width: 80, height: 40 },
        },
        { id: "gw", label: "", shape: "rhombus", bbox: { x: 200, y: 10, width: 30, height: 30 } },
      ],
      edges: [{ id: "e1", source: "card", target: "gw" }],
    };
    const spans = [span("Account Plan", 15, 12, 20)];
    const { graph: out } = segregateContextualTexts(graph, spans);
    const gw = out.nodes.find((n) => n.id === "gw");
    expect(gw?.shape).toBe("rhombus");
    expect(gw?.label).toBe("");
  });
});

describe("pipeline offline fuse→segregate→drop", () => {
  it("corrige grafia, segrega contexto e preserva rhombus vazio", () => {
    const spans = fixture.spans as PdfTextSpan[];
    const baseGraph: ImportGraph = {
      nodes: [
        {
          id: "n1",
          label: "Acoes de Plano de Conta",
          shape: "rectangle",
          bbox: { x: 80, y: 70, width: 60, height: 50 },
        },
        {
          id: "spurious",
          label: '"Citação longa de autor famoso aqui"',
          shape: "rectangle",
          bbox: { x: 88, y: 94, width: 45, height: 8 },
        },
        { id: "gw", label: "", shape: "rhombus", bbox: { x: 200, y: 70, width: 30, height: 30 } },
      ],
      edges: [{ id: "e1", source: "n1", target: "gw" }],
      method: "pdf-fusion",
    };

    const fused = fuseLabelsByText(baseGraph, spans);
    expect(fused.graph.nodes[0].label).toBe("Ações de Plano de Conta");

    const seg = segregateContextualTexts(fused.graph, spans);
    const dropped = dropSpuriousNodes(seg.graph);

    expect(dropped.annotations?.length).toBeGreaterThanOrEqual(1);
    expect(dropped.nodes.some((n) => n.label.startsWith('"'))).toBe(false);
    expect(dropped.nodes.some((n) => n.id === "gw" && n.shape === "rhombus")).toBe(
      true
    );
    expect(
      [...seg.warnings, ...(dropped.warnings ?? [])].some(
        (w) => w.includes("Segregação") || w.includes("Fusão")
      )
    ).toBe(true);

    for (const n of dropped.nodes) {
      if (n.id === "n1") expect(n.shape).toBe("rectangle");
      if (n.id === "gw") expect(n.shape).toBe("rhombus");
    }
  });
});
