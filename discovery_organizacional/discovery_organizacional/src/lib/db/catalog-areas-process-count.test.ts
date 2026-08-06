import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./pool", () => ({
  pool: { query: vi.fn() },
}));

vi.mock("@/lib/org/context", () => ({
  getOrganizationId: vi.fn(() => "org-1"),
}));

import { pool } from "./pool";
import {
  countProcessesUsingArea,
  listCatalogAreas,
} from "./catalog-queries";

const mockedQuery = vi.mocked(pool.query);

describe("catalog areas ↔ processes", () => {
  beforeEach(() => {
    mockedQuery.mockReset();
  });

  it("countProcessesUsingArea usa campaigns.catalog_area_id", async () => {
    mockedQuery.mockResolvedValueOnce({
      rows: [{ count: 7 }],
      rowCount: 1,
    } as never);

    const n = await countProcessesUsingArea(
      "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee"
    );
    expect(n).toBe(7);
    expect(String(mockedQuery.mock.calls[0]?.[0])).toContain(
      "catalog_area_id"
    );
  });

  it("listCatalogAreas inclui process_count", async () => {
    mockedQuery.mockResolvedValueOnce({
      rows: [
        {
          id: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
          organization_id: "org-1",
          name: "TI",
          code: null,
          color: null,
          created_at: "",
          updated_at: "",
          process_count: 3,
        },
      ],
      rowCount: 1,
    } as never);

    const rows = await listCatalogAreas();
    expect(rows[0].process_count).toBe(3);
    expect(String(mockedQuery.mock.calls[0]?.[0])).toContain("process_count");
  });
});
