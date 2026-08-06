import { describe, expect, it } from "vitest";
import {
  addOrphanTextNodes,
  dedupePdfNodes,
  isCardLikePdfShape,
} from "./pdf-node-utils";

describe("isCardLikePdfShape", () => {
  it("aceita faixa fina Miro com label", () => {
    expect(isCardLikePdfShape({ x: 0, y: 0, width: 16, height: 6 }, "Objetivo")).toBe(
      true
    );
  });

  it("rejeita ruído minúsculo sem label", () => {
    expect(isCardLikePdfShape({ x: 0, y: 0, width: 4, height: 4 }, "")).toBe(false);
  });
});

describe("dedupePdfNodes", () => {
  it("remove duplicatas com mesmo prefixo de label próximas", () => {
    const nodes = dedupePdfNodes([
      {
        id: "a",
        label: "Cabe ajustes?",
        shape: "rectangle",
        bbox: { x: 10, y: 10, width: 20, height: 8 },
      },
      {
        id: "b",
        label: "Cabe ajustes?",
        shape: "rectangle",
        bbox: { x: 12, y: 11, width: 20, height: 8 },
      },
    ]);
    expect(nodes).toHaveLength(1);
  });
});

describe("addOrphanTextNodes", () => {
  it("adiciona textos não cobertos por shapes existentes", () => {
    const extras = addOrphanTextNodes(
      [{ str: "Kickoff", x: 200, y: 50, width: 40, height: 8 }],
      [
        {
          id: "a",
          label: "Outro",
          shape: "rectangle",
          bbox: { x: 0, y: 0, width: 30, height: 10 },
        },
      ]
    );
    expect(extras).toHaveLength(1);
    expect(extras[0]?.label).toBe("Kickoff");
  });
});
