import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./pool", () => ({
  pool: { query: vi.fn() },
}));

vi.mock("@/lib/org/context", () => ({
  getOrganizationId: vi.fn(() => "org-test-uuid"),
}));

import { pool } from "./pool";
import {
  createCatalogSystem,
  ensureCatalogSystem,
  getCatalogSystemByName,
} from "./catalog-queries";

const mockedQuery = vi.mocked(pool.query);

describe("createCatalogSystem", () => {
  beforeEach(() => {
    mockedQuery.mockReset();
  });
  it("defaults icon_key to Database", async () => {
    mockedQuery
      .mockResolvedValueOnce({ rows: [{ exists: false }], rowCount: 1 } as never)
      .mockResolvedValueOnce({
        rows: [
          {
            id: "sys-1",
            organization_id: "org-test-uuid",
            name: "SAP",
            icon_key: "Database",
            description: "",
            created_at: "",
            updated_at: "",
          },
        ],
        rowCount: 1,
      } as never);

    const result = await createCatalogSystem({ name: "SAP" }, "org-test-uuid");
    expect(result.icon_key).toBe("Database");

    const insertSql = String(mockedQuery.mock.calls[1]?.[0] ?? "");
    expect(insertSql).toContain("INSERT INTO catalog_systems");
    expect(mockedQuery.mock.calls[1]?.[1]).toEqual([
      "org-test-uuid",
      "SAP",
      "Database",
      "",
    ]);
  });
});

describe("getCatalogSystemByName", () => {
  beforeEach(() => {
    mockedQuery.mockReset();
  });

  it("returns row when name matches case-insensitively", async () => {
    mockedQuery.mockResolvedValueOnce({
      rows: [
        {
          id: "sys-1",
          organization_id: "org-test-uuid",
          name: "SAP",
          icon_key: "Database",
          description: "",
          created_at: "",
          updated_at: "",
        },
      ],
      rowCount: 1,
    } as never);

    const result = await getCatalogSystemByName("sap", "org-test-uuid");
    expect(result?.name).toBe("SAP");
  });
});

describe("ensureCatalogSystem", () => {
  beforeEach(() => {
    mockedQuery.mockReset();
  });

  it("returns existing system without insert", async () => {
    const existing = {
      id: "sys-1",
      organization_id: "org-test-uuid",
      name: "SAP",
      icon_key: "Database",
      description: "",
      created_at: "",
      updated_at: "",
    };
    mockedQuery.mockResolvedValueOnce({ rows: [existing], rowCount: 1 } as never);

    const result = await ensureCatalogSystem("SAP", "org-test-uuid");
    expect(result).toEqual(existing);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it("creates system when name is new", async () => {
    mockedQuery
      .mockResolvedValueOnce({ rows: [], rowCount: 0 } as never)
      .mockResolvedValueOnce({ rows: [{ exists: false }], rowCount: 1 } as never)
      .mockResolvedValueOnce({
        rows: [
          {
            id: "sys-2",
            organization_id: "org-test-uuid",
            name: "Totvs",
            icon_key: "Database",
            description: "",
            created_at: "",
            updated_at: "",
          },
        ],
        rowCount: 1,
      } as never);

    const result = await ensureCatalogSystem("Totvs", "org-test-uuid");
    expect(result.name).toBe("Totvs");
    expect(mockedQuery).toHaveBeenCalledTimes(3);
  });
});
