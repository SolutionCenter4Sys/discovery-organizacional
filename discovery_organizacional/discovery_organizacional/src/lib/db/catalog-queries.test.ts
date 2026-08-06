import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./pool", () => ({
  pool: {
    query: vi.fn(),
  },
}));

vi.mock("@/lib/org/context", () => ({
  getOrganizationId: vi.fn(() => "org-test-uuid"),
}));

import { pool } from "./pool";
import { createCatalogArea, listCatalogAreas } from "./catalog-queries";

const mockedQuery = vi.mocked(pool.query);

describe("catalog-queries areas", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("listCatalogAreas SQL includes WHERE organization_id = $1", async () => {
    mockedQuery.mockResolvedValue({ rows: [], rowCount: 0 } as never);

    await listCatalogAreas("org-test-uuid");

    const sql = String(mockedQuery.mock.calls[0]?.[0] ?? "");
    expect(sql).toContain("WHERE a.organization_id = $1");
    expect(sql).toContain("process_count");
    expect(mockedQuery.mock.calls[0]?.[1]).toEqual(["org-test-uuid"]);
  });

  it("createCatalogArea rejects duplicate name case-insensitive", async () => {
    mockedQuery.mockResolvedValueOnce({
      rows: [{ exists: true }],
      rowCount: 1,
    } as never);

    await expect(
      createCatalogArea({ name: "Financeiro" }, "org-test-uuid")
    ).rejects.toThrow("Já existe uma área com este nome");

    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });
});
