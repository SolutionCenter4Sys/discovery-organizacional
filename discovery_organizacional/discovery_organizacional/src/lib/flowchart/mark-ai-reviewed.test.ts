import { describe, expect, it } from "vitest";
import {
  countAiGenerated,
  listPendingAiGenerated,
  markAllAiGeneratedReviewed,
  markEdgeReviewed,
  markNodeReviewed,
  promoteSource,
} from "./mark-ai-reviewed";
import type { ReactFlowJson } from "@/types/flowchart";

const json: ReactFlowJson = {
  version: 1,
  nodes: [
    {
      id: "n1",
      type: "action",
      position: { x: 0, y: 0 },
      data: { label: "IA step", source: "ai-generated" },
    },
    {
      id: "n2",
      type: "action",
      position: { x: 0, y: 0 },
      data: { label: "Human", source: "human" },
    },
  ],
  edges: [
    {
      id: "e1",
      source: "n1",
      target: "n2",
      type: "smoothstep",
      data: { source: "ai-generated", kind: "default" },
    },
  ],
};

describe("mark-ai-reviewed", () => {
  it("promoteSource só altera ai-generated", () => {
    expect(promoteSource("ai-generated")).toBe("ai-reviewed");
    expect(promoteSource("human")).toBe("human");
  });

  it("markAllAiGeneratedReviewed promove nós e arestas", () => {
    const next = markAllAiGeneratedReviewed(json);
    expect(next.nodes[0].data.source).toBe("ai-reviewed");
    expect(next.nodes[1].data.source).toBe("human");
    expect(next.edges[0].data.source).toBe("ai-reviewed");
  });

  it("markNodeReviewed altera só o nó alvo", () => {
    const next = markNodeReviewed(json, "n1");
    expect(next.nodes[0].data.source).toBe("ai-reviewed");
    expect(next.nodes[1].data.source).toBe("human");
    expect(next.edges[0].data.source).toBe("ai-generated");
  });

  it("markEdgeReviewed altera só a aresta alvo", () => {
    const next = markEdgeReviewed(json, "e1");
    expect(next.edges[0].data.source).toBe("ai-reviewed");
    expect(next.nodes[0].data.source).toBe("ai-generated");
  });

  it("listPendingAiGenerated lista nó e aresta pendentes", () => {
    const pending = listPendingAiGenerated(json);
    expect(pending).toHaveLength(2);
    expect(pending.some((p) => p.kind === "node" && p.id === "n1")).toBe(true);
    expect(pending.some((p) => p.kind === "edge" && p.id === "e1")).toBe(true);
  });

  it("countAiGenerated conta elementos pendentes", () => {
    expect(countAiGenerated(json)).toBe(2);
    expect(countAiGenerated(markAllAiGeneratedReviewed(json))).toBe(0);
  });
});
