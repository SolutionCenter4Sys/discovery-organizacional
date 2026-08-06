import { describe, expect, it } from "vitest";
import {
  buildFallbackDescription,
  extractFlowMetadata,
  orderFlowSteps,
} from "./extract-flow-metadata";

const sampleJson = {
  version: 1 as const,
  nodes: [
    {
      id: "start",
      type: "start" as const,
      position: { x: 0, y: 0 },
      data: { label: "Pedido recebido", source: "ai-generated" as const },
    },
    {
      id: "a1",
      type: "action" as const,
      position: { x: 200, y: 0 },
      data: {
        label: "Validar dados",
        source: "ai-generated" as const,
        responsavel: "Analista Fiscal",
      },
    },
    {
      id: "sys1",
      type: "system" as const,
      position: { x: 400, y: 0 },
      data: { label: "SAP", source: "ai-generated" as const },
    },
    {
      id: "end",
      type: "end" as const,
      position: { x: 600, y: 0 },
      data: { label: "Processo concluído", source: "ai-generated" as const },
    },
  ],
  edges: [
    {
      id: "e1",
      source: "start",
      target: "a1",
      type: "smoothstep" as const,
      data: { source: "ai-generated" as const, kind: "default" as const },
    },
    {
      id: "e2",
      source: "a1",
      target: "sys1",
      type: "smoothstep" as const,
      data: { source: "ai-generated" as const, kind: "default" as const },
    },
    {
      id: "e3",
      source: "sys1",
      target: "end",
      type: "smoothstep" as const,
      data: { source: "ai-generated" as const, kind: "default" as const },
    },
  ],
};

describe("extractFlowMetadata", () => {
  it("ordena etapas em sequência do fluxo", () => {
    const ordered = orderFlowSteps(sampleJson);
    expect(ordered.map((n) => n.id)).toEqual(["start", "a1", "sys1", "end"]);
  });

  it("extrai atores, sistemas e gatilhos dos nós", () => {
    const meta = extractFlowMetadata(sampleJson);
    expect(meta.actors).toContain("Analista Fiscal");
    expect(meta.systems).toContain("SAP");
    expect(meta.triggers).toContain("Pedido recebido");
    expect(meta.orderedSteps.length).toBe(4);
  });

  it("gera descrição fallback em prosa a partir das etapas", () => {
    const meta = extractFlowMetadata(sampleJson);
    const desc = buildFallbackDescription(meta);
    expect(desc).toContain("Validar dados");
    expect(desc).not.toMatch(/importado/i);
  });
});
