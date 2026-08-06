import { describe, expect, it } from "vitest";
import type { ImportAnnotation, ImportNode } from "../types";
import { attachAnnotationsToNodes } from "./attach-annotations";

function node(
  id: string,
  bbox: { x: number; y: number; width: number; height: number }
): ImportNode {
  return { id, label: id, shape: "rectangle", bbox };
}

describe("attachAnnotationsToNodes", () => {
  it("associa anotação ao nó com maior overlap de bbox", () => {
    const nodes = [
      node("node-a", { x: 0, y: 0, width: 100, height: 50 }),
      node("node-b", { x: 200, y: 0, width: 100, height: 50 }),
    ];
    const annotations: ImportAnnotation[] = [
      {
        text: "Citação",
        kind: "contextual",
        bbox: { x: 10, y: 5, width: 80, height: 40 },
      },
    ];
    const result = attachAnnotationsToNodes(annotations, nodes);
    expect(result.annotations[0].attachToNodeId).toBe("node-a");
    expect(result.warnings).toHaveLength(0);
  });

  it("preserva attachToNodeId pré-definido quando o nó existe", () => {
    const nodes = [node("node-a", { x: 0, y: 0, width: 100, height: 50 })];
    const annotations: ImportAnnotation[] = [
      {
        text: "Fixo",
        kind: "contextual",
        attachToNodeId: "node-a",
        bbox: { x: 500, y: 500, width: 10, height: 10 },
      },
    ];
    const result = attachAnnotationsToNodes(annotations, nodes);
    expect(result.annotations[0].attachToNodeId).toBe("node-a");
  });

  it("anotação sem overlap gera warning pt-BR", () => {
    const nodes = [node("node-a", { x: 0, y: 0, width: 50, height: 50 })];
    const annotations: ImportAnnotation[] = [
      {
        text: "Órfã",
        kind: "contextual",
        bbox: { x: 500, y: 500, width: 40, height: 20 },
      },
    ];
    const result = attachAnnotationsToNodes(annotations, nodes);
    expect(result.annotations[0].attachToNodeId).toBeUndefined();
    expect(result.warnings.some((w) => /sem card pai próximo/i.test(w))).toBe(
      true
    );
  });

  it("empate de overlap desempata por menor distância centróide-centróide", () => {
    const nodes = [
      node("node-a", { x: 0, y: 0, width: 100, height: 100 }),
      node("node-b", { x: 80, y: 0, width: 80, height: 100 }),
    ];
    const annotations: ImportAnnotation[] = [
      {
        text: "No meio",
        kind: "contextual",
        bbox: { x: 75, y: 45, width: 30, height: 10 },
      },
    ];
    const result = attachAnnotationsToNodes(annotations, nodes);
    expect(result.annotations[0].attachToNodeId).toBe("node-b");
  });
});
