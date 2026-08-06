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

vi.mock("@/lib/flowchart/layout-dagre", () => ({
  applyDagreLayout: <T extends { position: { x: number; y: number } }>(
    nodes: T[]
  ) => nodes,
}));

import type { MiroItemRaw } from "./client";
import { normalizeMiroFrame } from "./normalizer";

function shapeItem(
  id: string,
  shape: string,
  text: string,
  x: number,
  y: number
): MiroItemRaw {
  return {
    id,
    type: "shape",
    position: { x, y },
    geometry: { width: 200, height: 80 },
    data: { shape, text },
  };
}

function connector(
  id: string,
  startId: string,
  endId: string,
  opts?: { label?: string; dashed?: boolean }
): MiroItemRaw {
  return {
    id,
    type: "connector",
    data: {
      startItem: { id: startId },
      endItem: { id: endId },
      captions: opts?.label ? [{ content: opts.label }] : [],
    },
    style: opts?.dashed ? { strokeStyle: "dashed" } : { strokeStyle: "normal" },
  };
}

describe("normalizeMiroFrame", () => {
  it("classifica mock board: action, decision, start, end", () => {
    const items: MiroItemRaw[] = [
      shapeItem("start", "ellipse", "Início", 0, 0),
      shapeItem("action", "rectangle", "Processar pedido", 250, 0),
      shapeItem("decision", "rhombus", "Aprovado?", 500, 0),
      shapeItem("end", "ellipse", "Fim", 750, 0),
    ];
    const connectors: MiroItemRaw[] = [
      connector("e1", "start", "action"),
      connector("e2", "action", "decision"),
      connector("e3", "decision", "end", { label: "Sim" }),
    ];

    const { json } = normalizeMiroFrame({
      items,
      connectors,
      boardId: "board-1",
      frameId: "frame-1",
      options: { applyAutoLayout: false },
    });

    expect(json.nodes).toHaveLength(4);
    expect(json.edges).toHaveLength(3);

    const byId = Object.fromEntries(json.nodes.map((n) => [n.id, n.type]));
    expect(byId.start).toBe("start");
    expect(byId.action).toBe("action");
    expect(byId.decision).toBe("decision");
    expect(byId.end).toBe("end");
  });

  it("oval terminal com out-degree 0 classifica como end (GRPH-03)", () => {
    const items: MiroItemRaw[] = [
      shapeItem("start", "ellipse", "Início", 0, 0),
      shapeItem("terminal", "ellipse", "Encerrado", 400, 0),
    ];
    const connectors: MiroItemRaw[] = [
      connector("e1", "start", "terminal"),
    ];

    const { json } = normalizeMiroFrame({
      items,
      connectors,
      boardId: "b",
      frameId: "f",
      options: { applyAutoLayout: false },
    });

    const terminal = json.nodes.find((n) => n.id === "terminal");
    expect(terminal?.type).toBe("end");
  });

  it("retângulo com label Aprovado? permanece action (geometry-first)", () => {
    const items: MiroItemRaw[] = [
      shapeItem("rect", "rectangle", "Aprovado?", 0, 0),
    ];

    const { json } = normalizeMiroFrame({
      items,
      connectors: [],
      boardId: "b",
      frameId: "f",
      options: { applyAutoLayout: false },
    });

    expect(json.nodes[0].type).toBe("action");
    expect(json.nodes[0].data.label).toBe("Aprovado?");
  });

  it("connector dashed vira edge animated com kind exception", () => {
    const items: MiroItemRaw[] = [
      shapeItem("a", "rectangle", "A", 0, 0),
      shapeItem("b", "rectangle", "B", 300, 0),
    ];
    const connectors: MiroItemRaw[] = [
      connector("e-dash", "a", "b", { label: "Exceção", dashed: true }),
    ];

    const { json } = normalizeMiroFrame({
      items,
      connectors,
      boardId: "b",
      frameId: "f",
      options: { applyAutoLayout: false },
    });

    const edge = json.edges[0];
    expect(edge.animated).toBe(true);
    expect(edge.data.kind).toBe("exception");
    expect(edge.label).toBe("Exceção");
    expect(edge.type).toBe("smoothstep");
  });

  it("frame vazio emite warning pt-BR", () => {
    const { warnings } = normalizeMiroFrame({
      items: [],
      connectors: [],
      boardId: "b",
      frameId: "f",
    });

    expect(warnings.some((w) => /frame escolhido não tem items/i.test(w))).toBe(
      true
    );
  });

  it("filtra items type frame", () => {
    const items: MiroItemRaw[] = [
      { id: "frame-1", type: "frame", data: { title: "Frame" } },
      shapeItem("n1", "rectangle", "Ação", 0, 0),
    ];

    const { json } = normalizeMiroFrame({
      items,
      connectors: [],
      boardId: "b",
      frameId: "f",
      options: { applyAutoLayout: false },
    });

    expect(json.nodes).toHaveLength(1);
    expect(json.nodes[0].id).toBe("n1");
  });

  it("denseCard preserva responsavel, systems e rawHtml", () => {
    const html =
      "<strong>RESPONSÁVEL:</strong> João Silva<br/><strong>SISTEMAS RELACIONADAS:</strong> SAP, Salesforce";
    const items: MiroItemRaw[] = [
      {
        id: "card-1",
        type: "card",
        position: { x: 0, y: 0 },
        geometry: { width: 240, height: 120 },
        data: { title: html },
      },
    ];

    const { json } = normalizeMiroFrame({
      items,
      connectors: [],
      boardId: "b",
      frameId: "f",
      options: { applyAutoLayout: false, aiRunId: "run-test" },
    });

    const card = json.nodes[0];
    expect(card.type).toBe("denseCard");
    expect(card.data.responsavel).toBe("João Silva");
    expect(card.data.systems).toEqual(["SAP", "Salesforce"]);
    expect(card.data.raw).toContain("RESPONSÁVEL");
    expect(card.data.ai_run_id).toBe("run-test");
    expect(card.data.ai_model).toBe("miro");
  });

  it("retorna NormalizationResult com version 1", () => {
    const { json, warnings } = normalizeMiroFrame({
      items: [shapeItem("n1", "rectangle", "A", 0, 0)],
      connectors: [],
      boardId: "b",
      frameId: "f",
    });

    expect(json.version).toBe(2);
    expect(Array.isArray(warnings)).toBe(true);
  });
});
