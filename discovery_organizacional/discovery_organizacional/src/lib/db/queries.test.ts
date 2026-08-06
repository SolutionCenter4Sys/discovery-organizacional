import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./pool", () => ({
  pool: {
    query: vi.fn(),
  },
}));

vi.mock("@/lib/org/context", () => ({
  getOrganizationId: vi.fn(() => "org-test-uuid"),
}));

vi.mock("@/lib/db/catalog-queries", () => ({
  ensureCatalogAreaForCampaignName: vi.fn(async () => "area-uuid-1"),
}));

import { pool } from "./pool";
import {
  promoteProcessToMapped,
  updateCampaign,
  updateProcess,
} from "./queries";
import { ensureCatalogAreaForCampaignName } from "@/lib/db/catalog-queries";

const mockedQuery = vi.mocked(pool.query);

const sampleCampaign = {
  id: "camp-1",
  name: "Campanha",
  area: "Financeiro",
  description: "Desc",
  status: "active" as const,
  slug: "campanha",
  mode: "deep" as const,
  created_by: "user-1",
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
};

const sampleProcess = {
  id: "proc-1",
  campaign_id: "camp-1",
  area_name: "Financeiro",
  sub_area_name: "",
  process_name: "Processo",
  interviewee_name: "",
  interviewee_contact: "",
  manager_name: "",
  manager_contact: "",
  status: "pending" as const,
  pipeline_stage: "identified" as const,
  process_stage: "created" as const,
  creation_method: null,
  discovery_mode: "deep" as const,
  review_status: "pending_review" as const,
  reviewer_notes: null,
  roi_hourly_rate_area: null,
  roi_hourly_rate_dev: null,
  roi_hours_to_build: null,
  roi_working_hours_month: null,
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
};

describe("updateProcess column whitelist", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedQuery.mockResolvedValue({ rows: [sampleProcess], rowCount: 1 } as never);
  });

  it("does not include malicious_column in SQL", async () => {
    await updateProcess("proc-1", {
      malicious_column: "x",
      process_name: "OK",
    } as never);

    const sql = String(mockedQuery.mock.calls[0]?.[0] ?? "");
    expect(sql).not.toContain("malicious_column");
    expect(sql).not.toContain("password_hash");
    expect(sql).toContain("process_name");
  });

  it("rejects role and password_hash keys in SQL", async () => {
    await updateProcess("proc-1", {
      role: "admin",
      password_hash: "hacked",
      process_name: "OK",
    } as never);

    const sql = String(mockedQuery.mock.calls[0]?.[0] ?? "");
    expect(sql).not.toMatch(/\brole\b\s*=/);
    expect(sql).not.toContain("password_hash");
    expect(sql).toContain("process_name");
  });

  it("generates SET clause for valid process_name", async () => {
    await updateProcess("proc-1", { process_name: "Novo nome" });

    const sql = String(mockedQuery.mock.calls[0]?.[0] ?? "");
    expect(sql).toMatch(/UPDATE processes SET/);
    expect(sql).toContain("process_name = $1");
    expect(mockedQuery.mock.calls[0]?.[1]).toEqual(["Novo nome", "proc-1"]);
  });

  it("returns existing row when no allowed fields remain after filter", async () => {
    await updateProcess("proc-1", { malicious_column: "x" } as never);

    const sql = String(mockedQuery.mock.calls[0]?.[0] ?? "");
    expect(sql).toContain("SELECT * FROM processes WHERE id = $1");
    expect(sql).not.toContain("UPDATE processes");
  });
});

describe("updateCampaign column whitelist", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedQuery.mockResolvedValue({ rows: [sampleCampaign], rowCount: 1 } as never);
  });

  it("updates name successfully with whitelisted column", async () => {
    const result = await updateCampaign("camp-1", { name: "OK" });

    expect(ensureCatalogAreaForCampaignName).toHaveBeenCalledWith(
      "OK",
      "org-test-uuid"
    );
    const sql = String(mockedQuery.mock.calls[0]?.[0] ?? "");
    expect(sql).toMatch(/UPDATE campaigns SET/);
    expect(sql).toContain("name = $1");
    expect(sql).toContain("catalog_area_id");
    expect(mockedQuery.mock.calls[0]?.[1]).toEqual([
      "OK",
      "area-uuid-1",
      "camp-1",
    ]);
    expect(result.name).toBe("Campanha");
  });

  it("returns existing row when no allowed fields remain after filter", async () => {
    await updateCampaign("camp-1", { slug: "injected" } as never);

    const sql = String(mockedQuery.mock.calls[0]?.[0] ?? "");
    expect(sql).toContain("SELECT * FROM campaigns WHERE id = $1");
    expect(sql).not.toContain("UPDATE campaigns");
  });
});

describe("promoteProcessToMapped (PROD-06)", () => {
  const mappedProcess = { ...sampleProcess, process_stage: "mapped" as const };

  beforeEach(() => {
    vi.clearAllMocks();
    mockedQuery.mockReset();
  });

  it("promotes created → mapped and records history", async () => {
    mockedQuery
      .mockResolvedValueOnce({ rows: [sampleProcess], rowCount: 1 } as never)
      .mockResolvedValueOnce({ rows: [sampleProcess], rowCount: 1 } as never)
      .mockResolvedValueOnce({ rows: [], rowCount: 0 } as never)
      .mockResolvedValueOnce({ rows: [mappedProcess], rowCount: 1 } as never);

    const result = await promoteProcessToMapped("proc-1", "user-1", "Fluxograma aprovado");

    expect(result?.process_stage).toBe("mapped");
    const historySql = String(mockedQuery.mock.calls[2]?.[0] ?? "");
    expect(historySql).toContain("process_stage_history");
  });

  it("is idempotent when process is already mapped", async () => {
    mockedQuery.mockResolvedValueOnce({ rows: [mappedProcess], rowCount: 1 } as never);

    const result = await promoteProcessToMapped("proc-1", "user-1", "Fluxograma aprovado");

    expect(result?.process_stage).toBe("mapped");
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it("returns null when process does not exist", async () => {
    mockedQuery.mockResolvedValueOnce({ rows: [], rowCount: 0 } as never);

    const result = await promoteProcessToMapped("missing", "user-1", "note");

    expect(result).toBeNull();
  });
});
