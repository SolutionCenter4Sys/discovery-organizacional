import { describe, expect, it } from "vitest";
import type { ImportGraph } from "../types";
import {
  buildTitleCandidates,
  diceSimilarity,
  dropSpuriousNodes,
  fuseLabelsByText,
  isContextualFlowLabel,
  mergeStripGraphs,
  shouldReplaceVisionLabel,
  stripContextualFlowNodes,
} from "./pdf-fusion-merge";
import type { PdfTextSpan } from "./pdf-pymupdf-spans";

function span(text: string, x: number, y: number, w = 10, h = 1.4): PdfTextSpan {
  return { x, y, x1: x + w, y1: y + h, text };
}

describe("diceSimilarity", () => {
  it("retorna 1 para strings iguais e <1 para variações", () => {
    expect(diceSimilarity("Account Plan", "Account Plan")).toBe(1);
    expect(diceSimilarity("Validação", "Viabilidade")).toBeLessThan(1);
    expect(diceSimilarity("", "x")).toBe(0);
  });
});

describe("buildTitleCandidates", () => {
  it("inclui spans curtos isolados como candidatos limpos", () => {
    const spans = [
      span("Ações de Plano de Conta", 87, 72, 14),
      span("Material", 105, 71, 6),
      span('"Citação longa de autor famoso aqui"', 90, 95, 40),
      span("Documento Interno", 457, 9, 20),
    ];
    const cands = buildTitleCandidates(spans);
    expect(cands).toContain("Ações de Plano de Conta");
    // ruído (citação/cabeçalho) não vira candidato
    expect(cands.some((c) => c.startsWith('"'))).toBe(false);
    expect(cands).not.toContain("Documento Interno");
  });
});

describe("shouldReplaceVisionLabel", () => {
  it("estende truncamento mas não troca por candidato distinto", () => {
    expect(
      shouldReplaceVisionLabel("Acompanhamento de", "Acompanhamento periódico de Pós Venda", 0.5)
    ).toBe(true);
    expect(
      shouldReplaceVisionLabel("Oportunidade", "Encaminhamento de informações inanimadas", 0.5)
    ).toBe(false);
  });
});

describe("isContextualFlowLabel", () => {
  it("detecta instrução interna de card", () => {
    expect(
      isContextualFlowLabel("Cliente deve ser cadastrado na URG Central e Contactar")
    ).toBe(true);
    expect(isContextualFlowLabel("Oportunidade")).toBe(false);
  });
});

describe("stripContextualFlowNodes", () => {
  it("remove nó fantasma e conecta vizinhos", () => {
    const graph: ImportGraph = {
      nodes: [
        {
          id: "ghost",
          label: "Cliente deve ser cadastrado na URG Central e Contactar",
          shape: "ellipse",
        },
        { id: "start", label: "Oportunidade", shape: "ellipse" },
        { id: "next", label: "Posicionamento", shape: "rectangle" },
      ],
      edges: [
        { id: "e0", source: "ghost", target: "start" },
        { id: "e1", source: "start", target: "next" },
      ],
    };
    const out = stripContextualFlowNodes(graph);
    expect(out.nodes.map((n) => n.id)).toEqual(["start", "next"]);
    expect(out.edges.some((e) => e.source === "start" && e.target === "next")).toBe(true);
  });
});

describe("fuseLabelsByText", () => {
  const spans = [
    span("Viabilidade e Solução para a", 316, 88, 30),
    span("Oportunidade", 320, 90, 12),
    span("Account Plan", 20, 87, 12),
  ];

  it("estende rótulo truncado pelo título nativo mais longo", () => {
    const graph: ImportGraph = {
      nodes: [{ id: "n1", label: "Acompanhamento de", shape: "rectangle" }],
      edges: [],
      method: "vision",
    };
    const spans = [
      span("Acompanhamento periódico de Pós Venda", 10, 10, 40),
      span("(serviços em curso)", 10, 12, 20),
    ];
    const { graph: out, correctedLabels } = fuseLabelsByText(graph, spans);
    expect(out.nodes[0].label).toContain("Acompanhamento periódico");
    expect(correctedLabels).toBe(1);
  });

  it("não substitui rótulo completo por candidato semanticamente diferente", () => {
    const graph: ImportGraph = {
      nodes: [{ id: "n1", label: "Oportunidade", shape: "ellipse" }],
      edges: [],
    };
    const spans = [span("Encaminhamento de informações inanimadas", 10, 10, 40)];
    const { graph: out, correctedLabels } = fuseLabelsByText(graph, spans);
    expect(out.nodes[0].label).toBe("Oportunidade");
    expect(correctedLabels).toBe(0);
  });

  it("mantém o rótulo quando nenhum candidato passa do limiar", () => {
    const graph: ImportGraph = {
      nodes: [{ id: "n1", label: "ZZZ inexistente", shape: "rectangle" }],
      edges: [],
    };
    const { graph: out, correctedLabels } = fuseLabelsByText(graph, spans);
    expect(out.nodes[0].label).toBe("ZZZ inexistente");
    expect(correctedLabels).toBe(0);
  });
});

describe("mergeStripGraphs", () => {
  it("deduplica nós sobrepostos por rótulo e remapeia arestas", () => {
    const image = { width: 1000, height: 500 };
    const g1: ImportGraph = {
      nodes: [
        { id: "a", label: "Account Plan", shape: "ellipse", bbox: { x: 10, y: 10, width: 50, height: 50 } },
        { id: "b", label: "Qualificação", shape: "rhombus", bbox: { x: 300, y: 10, width: 50, height: 50 } },
      ],
      edges: [{ id: "e1", source: "a", target: "b" }],
      method: "pdf-fusion",
    };
    const g2: ImportGraph = {
      nodes: [
        { id: "x", label: "Qualificação", shape: "rhombus", bbox: { x: 305, y: 12, width: 50, height: 50 } },
        { id: "y", label: "Account Review", shape: "ellipse", bbox: { x: 800, y: 10, width: 50, height: 50 } },
      ],
      edges: [{ id: "e2", source: "x", target: "y" }],
    };
    const merged = mergeStripGraphs([g1, g2], image);
    expect(merged.nodes).toHaveLength(3); // Qualificação deduplicado
    const labels = merged.nodes.map((n) => n.label).sort();
    expect(labels).toEqual(["Account Plan", "Account Review", "Qualificação"]);
    expect(merged.edges).toHaveLength(2);
    expect(merged.method).toBe("pdf-fusion");
  });
});

describe("mergeStripGraphs IMP-05 prospecções paralelas", () => {
  const image = { width: 2400, height: 1200 };

  it("mantém três prospecções distintas em posições separadas (IMP-05)", () => {
    const strip: ImportGraph = {
      nodes: [
        {
          id: "p1",
          label: "Prospecção institucional",
          shape: "rectangle",
          bbox: { x: 100, y: 200, width: 80, height: 40 },
        },
        {
          id: "p2",
          label: "Prospecção técnica",
          shape: "rectangle",
          bbox: { x: 100, y: 500, width: 80, height: 40 },
        },
        {
          id: "p3",
          label: "Entendimento oportunidade",
          shape: "rectangle",
          bbox: { x: 100, y: 800, width: 80, height: 40 },
        },
      ],
      edges: [],
    };
    const merged = mergeStripGraphs([strip], image);
    expect(merged.nodes).toHaveLength(3);
  });

  it("não colapsa mesmo label em posições distantes", () => {
    const strip: ImportGraph = {
      nodes: [
        {
          id: "a",
          label: "Qualificação",
          shape: "rhombus",
          bbox: { x: 100, y: 100, width: 50, height: 50 },
        },
        {
          id: "b",
          label: "Qualificação",
          shape: "rhombus",
          bbox: { x: 100, y: 400, width: 50, height: 50 },
        },
      ],
      edges: [],
    };
    const merged = mergeStripGraphs([strip], image);
    expect(merged.nodes).toHaveLength(2);
  });

  it("colapsa mesmo label em posições próximas", () => {
    const g1: ImportGraph = {
      nodes: [
        {
          id: "a",
          label: "Viabilidade",
          shape: "ellipse",
          bbox: { x: 500, y: 100, width: 50, height: 50 },
        },
      ],
      edges: [],
    };
    const g2: ImportGraph = {
      nodes: [
        {
          id: "b",
          label: "Viabilidade",
          shape: "ellipse",
          bbox: { x: 505, y: 102, width: 50, height: 50 },
        },
      ],
      edges: [],
    };
    const merged = mergeStripGraphs([g1, g2], image);
    expect(merged.nodes).toHaveLength(1);
  });
});

describe("IMP-01 smoke merge multi-strip", () => {
  it("mantém ≥18 nós únicos com prospecções e losangos", () => {
    const image = { width: 2400, height: 1200 };
    const marcos = [
      "Account Plan",
      "Account Review",
      "Upselling",
      "Crosselling",
      "Viabilidade",
      "Gerar proposta?",
    ];
    const prospec = [
      "Prospecção institucional",
      "Prospecção técnica",
      "Entendimento oportunidade",
    ];
    const etapas = [
      "Qualificação lead",
      "Análise técnica",
      "Proposta comercial",
      "Negociação",
      "Fechamento",
      "Onboarding",
      "Suporte",
      "Renovação",
      "Expansão",
    ];

    const makeStrip = (offsetY: number, prefix: string): ImportGraph => {
      const nodes: ImportGraph["nodes"] = [];
      let x = 50;
      const all = [...marcos, ...prospec, ...etapas];
      for (let i = 0; i < all.length; i++) {
        const label = all[i];
        const isRhombus = label.includes("?") || label === "Qualificação lead";
        nodes.push({
          id: `${prefix}_n${i}`,
          label,
          shape: isRhombus ? "rhombus" : label.includes("Account") ? "ellipse" : "rectangle",
          bbox: { x, y: offsetY + (i % 5) * 80, width: 60, height: 40 },
        });
        x += 120;
      }
      return { nodes, edges: [], method: "pdf-fusion" };
    };

    const stripGraphs = [
      makeStrip(50, "s0"),
      makeStrip(350, "s1"),
      makeStrip(650, "s2"),
      makeStrip(950, "s3"),
    ];

    const merged = mergeStripGraphs(stripGraphs, image);
    expect(merged.nodes.length).toBeGreaterThanOrEqual(18);
    expect(
      merged.nodes.filter((n) => /prospec/i.test(n.label)).length
    ).toBeGreaterThanOrEqual(3);
    expect(merged.nodes.filter((n) => n.shape === "rhombus").length).toBeGreaterThanOrEqual(
      2
    );
  });
});

describe("dropSpuriousNodes", () => {
  it("preserva rhombus com label vazio (IMP-03)", () => {
    const graph: ImportGraph = {
      nodes: [
        { id: "a", label: "Account Plan", shape: "ellipse" },
        { id: "gw", label: "", shape: "rhombus" },
      ],
      edges: [{ id: "e1", source: "a", target: "gw" }],
    };
    const out = dropSpuriousNodes(graph);
    expect(out.nodes.map((n) => n.id)).toContain("gw");
    expect(out.edges).toHaveLength(1);
  });

  it("preserva nó conectado com label curto legítimo", () => {
    const graph: ImportGraph = {
      nodes: [
        { id: "a", label: "Start", shape: "ellipse" },
        { id: "b", label: "OK", shape: "rectangle" },
      ],
      edges: [{ id: "e1", source: "a", target: "b" }],
    };
    const out = dropSpuriousNodes(graph);
    expect(out.nodes.map((n) => n.id)).toEqual(["a", "b"]);
    expect(out.edges).toHaveLength(1);
  });

  it("remove nó desconectado na stoplist explícita", () => {
    const graph: ImportGraph = {
      nodes: [
        { id: "a", label: "Account Plan", shape: "ellipse" },
        { id: "b", label: "Material", shape: "rectangle" },
      ],
      edges: [],
    };
    const out = dropSpuriousNodes(graph, ["material"]);
    expect(out.nodes.map((n) => n.id)).toEqual(["a"]);
  });

  it("remove órfão desconectado vazio e preserva arestas válidas", () => {
    const graph: ImportGraph = {
      nodes: [
        { id: "a", label: "Account Plan", shape: "ellipse" },
        { id: "orphan", label: "", shape: "unknown" },
        { id: "gw", label: "", shape: "rhombus" },
      ],
      edges: [{ id: "e1", source: "a", target: "gw" }],
    };
    const out = dropSpuriousNodes(graph);
    expect(out.nodes.map((n) => n.id).sort()).toEqual(["a", "gw"]);
    expect(out.edges).toHaveLength(1);
    expect(out.edges[0].id).toBe("e1");
  });

  it("nó conectado na stoplist permanece (incident tem precedência)", () => {
    const graph: ImportGraph = {
      nodes: [
        { id: "a", label: "Account Plan", shape: "ellipse" },
        { id: "b", label: "Material", shape: "rectangle" },
        { id: "gw", label: "", shape: "rhombus" },
      ],
      edges: [
        { id: "e1", source: "a", target: "gw" },
        { id: "e2", source: "a", target: "b" },
      ],
    };
    const out = dropSpuriousNodes(graph);
    expect(out.nodes.map((n) => n.id).sort()).toEqual(["a", "b", "gw"]);
    expect(out.edges).toHaveLength(2);
  });
});
