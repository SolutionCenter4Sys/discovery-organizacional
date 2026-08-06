import { mkdtempSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import path from "path";
import { afterEach, describe, expect, it } from "vitest";
import { loadEnvFiles } from "./load-env.mjs";

describe("loadEnvFiles", () => {
  const originalDatabaseUrl = process.env.DATABASE_URL;
  let tempRoot = "";

  afterEach(() => {
    if (originalDatabaseUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = originalDatabaseUrl;
    }
    delete process.env.DATABASE_SSL;
  });

  it("loads DATABASE_URL from .env when not set in shell", () => {
    tempRoot = mkdtempSync(path.join(tmpdir(), "gsd-env-"));
    writeFileSync(
      path.join(tempRoot, ".env"),
      'DATABASE_URL=postgresql+asyncpg://user:pass@localhost:5432/testdb\nDATABASE_SSL=true\n',
      "utf8"
    );

    delete process.env.DATABASE_URL;
    delete process.env.DATABASE_SSL;

    loadEnvFiles(tempRoot);

    expect(process.env.DATABASE_URL).toBe(
      "postgresql+asyncpg://user:pass@localhost:5432/testdb"
    );
    expect(process.env.DATABASE_SSL).toBe("true");
  });

  it(".env.local overrides .env for the same key", () => {
    tempRoot = mkdtempSync(path.join(tmpdir(), "gsd-env-"));
    writeFileSync(
      path.join(tempRoot, ".env"),
      "DATABASE_URL=postgresql://from-env\n",
      "utf8"
    );
    writeFileSync(
      path.join(tempRoot, ".env.local"),
      "DATABASE_URL=postgresql://from-local\n",
      "utf8"
    );

    delete process.env.DATABASE_URL;
    loadEnvFiles(tempRoot);

    expect(process.env.DATABASE_URL).toBe("postgresql://from-local");
  });
});
