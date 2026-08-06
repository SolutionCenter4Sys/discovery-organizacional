import { describe, expect, it } from "vitest";
import { isPlaceholderConsolidated } from "./consolidate-imported-flow";

describe("isPlaceholderConsolidated", () => {
  it("detecta placeholder de importação de arquivo", () => {
    expect(
      isPlaceholderConsolidated({
        description: "(importado de diagrama.png)",
        systems: [],
        actors: [],
        sources: [],
      })
    ).toBe(true);
  });

  it("detecta placeholder de importação Miro", () => {
    expect(
      isPlaceholderConsolidated({
        description: "(importado do Miro)",
        systems: [],
        actors: [],
        sources: [],
      })
    ).toBe(true);
  });

  it("preserva descrição de negócio existente", () => {
    expect(
      isPlaceholderConsolidated({
        description: "O processo inicia com a solicitação do cliente.",
        systems: ["SAP"],
        actors: ["Analista"],
        sources: [],
      })
    ).toBe(false);
  });
});
