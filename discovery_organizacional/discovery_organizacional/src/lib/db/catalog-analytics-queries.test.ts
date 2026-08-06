import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./pool", () => ({
  pool: { query: vi.fn() },
}));

vi.mock("@/lib/org/context", () => ({
  getOrganizationId: vi.fn(() => "org-1"),
}));

import { pool } from "./pool";
import {
  getCatalogCoverage,
  getClassifyFunnel,
} from "./catalog-analytics-queries";

const mockedQuery = vi.mocked(pool.query);

describe("catalog-analytics-queries", () => {
  beforeEach(() => {
    mockedQuery.mockReset();
  });

  it("calcula cobertura percentual", async () => {
    mockedQuery.mockResolvedValueOnce({
      rows: [
        {
          total_services: "10",
          active_services: "8",
          linked_to_process: "4",
          linked_to_system: "2",
        },
      ],
      rowCount: 1,
    } as never);

    const cov = await getCatalogCoverage();
    expect(cov.active_services).toBe(8);
    expect(cov.coverage_process_pct).toBe(50);
    expect(cov.coverage_system_pct).toBe(25);
  });

  it("agrega funil classify", async () => {
    mockedQuery.mockResolvedValueOnce({
      rows: [
        { status: "matched", n: "3" },
        { status: "no_match", n: "1" },
      ],
      rowCount: 2,
    } as never);

    const funnel = await getClassifyFunnel();
    expect(funnel.matched).toBe(3);
    expect(funnel.no_match).toBe(1);
    expect(funnel.total).toBe(4);
  });
});
