import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./pool", () => ({
  pool: { query: vi.fn() },
}));

vi.mock("@/lib/org/context", () => ({
  getOrganizationId: vi.fn(() => "org-1"),
}));

vi.mock("./tokens-queries", () => ({
  listTokensBalances: vi.fn(async () => [
    {
      area_id: "a1",
      available_tokens: -5,
      overdraft: true,
      capacity_tokens: 10,
      reserved_tokens: 10,
      consumed_tokens: 5,
      estorno_tokens: 0,
    },
  ]),
}));

import { pool } from "./pool";
import {
  getTokensConsumptionTrends,
  getTokensDemandFunnel,
  getResponsibleShowback,
} from "./tokens-analytics-queries";

const mockedQuery = vi.mocked(pool.query);

describe("tokens-analytics-queries", () => {
  beforeEach(() => {
    mockedQuery.mockReset();
  });

  it("funil de demandas", async () => {
    mockedQuery.mockResolvedValueOnce({
      rows: [
        { status: "criada", n: "2" },
        { status: "concluida", n: "1" },
      ],
      rowCount: 2,
    } as never);
    const f = await getTokensDemandFunnel();
    expect(f.criada).toBe(2);
    expect(f.concluida).toBe(1);
    expect(f.priorizada).toBe(0);
  });

  it("trends em ordem cronológica", async () => {
    mockedQuery.mockResolvedValueOnce({
      rows: [
        {
          competencia: "2026-07",
          reserved: "10",
          consumed: "4",
          estorno: "2",
        },
        {
          competencia: "2026-06",
          reserved: "5",
          consumed: "1",
          estorno: "0",
        },
      ],
      rowCount: 2,
    } as never);
    const trends = await getTokensConsumptionTrends(6);
    expect(trends[0].competencia).toBe("2026-06");
    expect(trends[1].competencia).toBe("2026-07");
  });

  it("showback por responsável", async () => {
    mockedQuery.mockResolvedValueOnce({
      rows: [
        {
          user_id: "u1",
          label: "a@b.com",
          reserved: "8",
          consumed: "3",
          demand_count: "2",
        },
      ],
      rowCount: 1,
    } as never);
    const rows = await getResponsibleShowback();
    expect(rows[0]).toMatchObject({
      label: "a@b.com",
      reserved: 8,
      consumed: 3,
    });
  });
});
