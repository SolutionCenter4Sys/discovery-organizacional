import { describe, expect, it, vi } from "vitest";
import {
  BASELINE_VERSIONS,
  runBaseline,
} from "./migration-helpers.mjs";

describe("migrate-baseline", () => {
  it("defines 12 baseline versions 000–011", () => {
    expect(BASELINE_VERSIONS).toHaveLength(12);
    expect(BASELINE_VERSIONS[0]).toBe("000");
    expect(BASELINE_VERSIONS[11]).toBe("011");
  });

  it("inserts each version with ON CONFLICT without reading SQL files", async () => {
    const insertCalls: unknown[][] = [];
    const client = {
      query: vi.fn(async (sql: string, params?: unknown[]) => {
        if (sql.includes("INSERT INTO schema_migrations")) {
          insertCalls.push(params ?? []);
          return { rowCount: 1 };
        }
        return { rows: [], rowCount: 0 };
      }),
    };

    await runBaseline(client);

    expect(insertCalls).toHaveLength(12);
    for (let i = 0; i < 12; i++) {
      expect(insertCalls[i]).toEqual([BASELINE_VERSIONS[i]]);
    }

    const insertSql = client.query.mock.calls.find((call) =>
      String(call[0]).includes("ON CONFLICT")
    );
    expect(insertSql?.[0]).toContain("ON CONFLICT (version) DO NOTHING");
  });

  it("is idempotent when versions already recorded", async () => {
    const client = {
      query: vi.fn(async (sql: string) => {
        if (sql.includes("INSERT INTO schema_migrations")) {
          return { rowCount: 0 };
        }
        return { rows: [], rowCount: 0 };
      }),
    };

    await expect(runBaseline(client)).resolves.toBeUndefined();
    expect(client.query).toHaveBeenCalledTimes(1 + BASELINE_VERSIONS.length);
  });
});
