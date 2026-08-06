import { describe, expect, it, vi, beforeEach } from "vitest";

vi.mock("./pool", () => ({
  pool: { query: vi.fn() },
}));

vi.mock("@/lib/org/context", () => ({
  getOrganizationId: vi.fn(() => "org-1"),
}));

import { pool } from "./pool";
import {
  hybridRetrieveCatalogServices,
  rrfScore,
} from "./catalog-retrieval-queries";

const mockedQuery = vi.mocked(pool.query);

describe("rrfScore", () => {
  it("rank 1 > rank 2", () => {
    expect(rrfScore(1)).toBeGreaterThan(rrfScore(2));
  });
});

describe("hybridRetrieveCatalogServices", () => {
  beforeEach(() => {
    mockedQuery.mockReset();
  });

  it("utterance vazia retorna []", async () => {
    expect(await hybridRetrieveCatalogServices({ utterance: "  " })).toEqual(
      []
    );
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it("funde lexical e semântico por RRF", async () => {
    mockedQuery
      .mockResolvedValueOnce({
        rows: [
          { id: "a", nome: "A", lex_score: 0.9 },
          { id: "b", nome: "B", lex_score: 0.5 },
        ],
        rowCount: 2,
      } as never)
      .mockResolvedValueOnce({
        rows: [
          { id: "b", nome: "B", sem_score: 0.8 },
          { id: "c", nome: "C", sem_score: 0.7 },
        ],
        rowCount: 2,
      } as never);

    const result = await hybridRetrieveCatalogServices({
      utterance: "fechamento",
      queryEmbedding: [0.1, 0.2],
      topK: 8,
    });

    expect(result.map((r) => r.id)).toContain("a");
    expect(result.map((r) => r.id)).toContain("b");
    expect(result.map((r) => r.id)).toContain("c");
    const b = result.find((r) => r.id === "b");
    expect(b?.score).toBeGreaterThan(0);
    // b aparece em ambos → score RRF maior que só lexical a
    const a = result.find((r) => r.id === "a");
    expect(b!.score).toBeGreaterThan(a!.score);
  });
});
