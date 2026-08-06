import { describe, expect, it, vi } from "vitest";
import {
  extractVersion,
  isBrownfieldLegacy,
  maybeAutoBaseline,
  normalizeDatabaseUrl,
  runMigrations,
} from "./migration-helpers.mjs";

describe("migrate runner", () => {
  it("normalizes SQLAlchemy-style DATABASE_URL for node-pg", () => {
    expect(
      normalizeDatabaseUrl(
        "postgresql+asyncpg://user:pass@host:5432/db"
      )
    ).toBe("postgresql://user:pass@host:5432/db");
    expect(normalizeDatabaseUrl("postgresql://host/db")).toBe(
      "postgresql://host/db"
    );
    expect(normalizeDatabaseUrl("postgres+psycopg2://host/db")).toBe(
      "postgres://host/db"
    );
  });

  it('extracts version prefix from "012_users_and_rbac.sql"', () => {
    expect(extractVersion("012_users_and_rbac.sql")).toBe("012_users_and_rbac");
    expect(extractVersion("000_full_setup.sql")).toBe("000_full_setup");
  });

  it("skips already applied versions", async () => {
    const client = {
      query: vi.fn(async (sql: string) => {
        if (sql.includes("SELECT version")) {
          return { rows: [{ version: "012_users_and_rbac" }] };
        }
        if (sql.includes("information_schema.tables") && sql.includes("organizations")) {
          return { rows: [] };
        }
        return { rows: [], rowCount: 0 };
      }),
    };

    const fs = {
      readdir: vi.fn(async () => ["012_users_and_rbac.sql"]),
      readFile: vi.fn(),
    };

    await runMigrations(client, "/migrations", fs);

    expect(fs.readFile).not.toHaveBeenCalled();
    expect(client.query).not.toHaveBeenCalledWith("BEGIN");
    expect(client.query).not.toHaveBeenCalledWith(
      expect.stringContaining("INSERT INTO schema_migrations"),
      ["012"]
    );
  });

  it("detects brownfield when campaigns exists but baseline versions missing", async () => {
    const client = {
      query: vi.fn(async (sql: string) => {
        if (sql.includes("SELECT version FROM schema_migrations")) {
          return { rows: [{ version: "000" }] };
        }
        if (sql.includes("information_schema.tables")) {
          return { rows: [{ "?column?": 1 }] };
        }
        return { rows: [], rowCount: 0 };
      }),
    };

    await expect(isBrownfieldLegacy(client)).resolves.toBe(true);
  });

  it("does not detect brownfield on empty database", async () => {
    const client = {
      query: vi.fn(async (sql: string) => {
        if (sql.includes("SELECT version FROM schema_migrations")) {
          return { rows: [] };
        }
        if (sql.includes("information_schema.tables")) {
          return { rows: [] };
        }
        return { rows: [], rowCount: 0 };
      }),
    };

    await expect(isBrownfieldLegacy(client)).resolves.toBe(false);
  });

  it("auto-baselines brownfield before applying pending migrations", async () => {
    let selectCount = 0;
    const client = {
      query: vi.fn(async (sql: string, params?: unknown[]) => {
        if (sql.includes("CREATE TABLE IF NOT EXISTS schema_migrations")) {
          return { rows: [], rowCount: 0 };
        }
        if (sql.includes("SELECT version FROM schema_migrations")) {
          selectCount++;
          if (selectCount === 1) return { rows: [{ version: "000" }] };
          return {
            rows: [
              { version: "000" },
              { version: "001" },
              { version: "002" },
              { version: "003" },
              { version: "004" },
              { version: "005" },
              { version: "006" },
              { version: "007" },
              { version: "008" },
              { version: "009" },
              { version: "010" },
              { version: "011" },
            ],
          };
        }
        if (sql.includes("information_schema.tables")) {
          if (sql.includes("organizations")) {
            return { rows: [{ "?column?": 1 }] };
          }
          return { rows: [{ "?column?": 1 }] };
        }
        if (sql.includes("INSERT INTO organizations")) {
          return { rows: [{ id: "550e8400-e29b-41d4-a716-446655440000" }] };
        }
        if (sql.includes("INSERT INTO schema_migrations") && params?.[0] !== "012_users_and_rbac") {
          return { rowCount: 1 };
        }
        return { rows: [], rowCount: 0 };
      }),
    };

    const fs = {
      readdir: vi.fn(async () => [
        "000_full_setup.sql",
        "001_initial_schema.sql",
        "012_users_and_rbac.sql",
      ]),
      readFile: vi.fn(async () => "SELECT 1"),
    };

    await runMigrations(client, "/migrations", fs);

    expect(fs.readFile).toHaveBeenCalledWith(
      "/migrations/012_users_and_rbac.sql",
      "utf8"
    );
  });

  it("rolls back transaction on SQL error", async () => {
    const client = {
      query: vi.fn(async (sql: string) => {
        if (sql.includes("SELECT version")) {
          return { rows: [] };
        }
        if (sql === "BEGIN") return { rows: [] };
        if (sql === "ROLLBACK") return { rows: [] };
        if (sql.includes("CREATE TABLE")) return { rows: [] };
        if (sql === "INVALID SQL") {
          throw new Error("syntax error");
        }
        return { rows: [] };
      }),
    };

    const fs = {
      readdir: vi.fn(async () => ["012_users_and_rbac.sql"]),
      readFile: vi.fn(async () => "INVALID SQL"),
    };

    await expect(
      runMigrations(client, "/migrations", fs)
    ).rejects.toThrow("syntax error");

    expect(client.query).toHaveBeenCalledWith("ROLLBACK");
    expect(client.query).not.toHaveBeenCalledWith("COMMIT");
  });
});
