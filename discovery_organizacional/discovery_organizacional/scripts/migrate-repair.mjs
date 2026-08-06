#!/usr/bin/env node
/**
 * Brownfield repair — reexecuta todo o SQL de db/migrations/ ignorando schema_migrations.
 * Útil quando migrate:baseline marcou 000–011 sem aplicar o DDL (colunas/tabelas faltando).
 *
 * - Pula 001_initial_schema.sql (não idempotente; brownfield já tem schema base).
 * - Demais arquivos são idempotentes ou toleram reexecução.
 *
 * Usage: npm run migrate:repair
 */
import { readdir, readFile } from "fs/promises";
import pg from "pg";
import path from "path";
import { fileURLToPath } from "url";
import {
  ensureDefaultOrganization,
  extractVersion,
  getSslConfig,
  normalizeDatabaseUrl,
} from "./migration-helpers.mjs";
import { loadEnvFiles } from "./load-env.mjs";

const SKIP_FILES = new Set(["001_initial_schema.sql"]);

/** Erros PostgreSQL aceitáveis em reexecução (objeto já existe). */
const BENIGN_CODES = new Set([
  "42710", // duplicate_object
  "42P07", // duplicate_table
  "42701", // duplicate_column
  "42P16", // invalid_table_definition (constraint/index já existe)
  "42723", // duplicate_function
]);

function isBenign(err) {
  if (BENIGN_CODES.has(err.code)) return true;
  const msg = String(err.message ?? "");
  return (
    msg.includes("already exists") ||
    msg.includes("duplicate key value") ||
    msg.includes("já existe")
  );
}

const projectRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const migrationsDir = path.join(projectRoot, "db", "migrations");

async function main() {
  loadEnvFiles(projectRoot);

  const connectionString = normalizeDatabaseUrl(process.env.DATABASE_URL);
  if (!connectionString) {
    console.error(
      "DATABASE_URL não configurada. Defina no shell ou em .env / .env.local na raiz do projeto."
    );
    process.exit(1);
  }

  const client = new pg.Client({ connectionString, ssl: getSslConfig() });
  await client.connect();

  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);

    const { rows: orgTable } = await client.query(`
      SELECT 1 FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = 'organizations'
      LIMIT 1
    `);
    if (orgTable.length > 0) {
      const orgId = await ensureDefaultOrganization(client);
      console.log(`org ready: ${orgId}`);
    }

    const files = (await readdir(migrationsDir))
      .filter((f) => f.endsWith(".sql"))
      .sort();

    for (const file of files) {
      if (SKIP_FILES.has(file)) {
        console.log(`skip ${file} (não idempotente — brownfield)`);
        continue;
      }

      const sql = await readFile(path.join(migrationsDir, file), "utf8");
      console.log(`repair ${file}...`);

      try {
        await client.query("BEGIN");
        await client.query(sql);
        await client.query(
          `INSERT INTO schema_migrations (version)
           VALUES ($1)
           ON CONFLICT (version) DO NOTHING`,
          [extractVersion(file)]
        );
        await client.query("COMMIT");
        console.log(`ok ${file}`);
      } catch (err) {
        await client.query("ROLLBACK");
        if (isBenign(err)) {
          console.log(`ok ${file} (já aplicado — ${err.code ?? "benign"})`);
          await client.query(
            `INSERT INTO schema_migrations (version)
             VALUES ($1)
             ON CONFLICT (version) DO NOTHING`,
            [extractVersion(file)]
          );
          continue;
        }
        console.error(`failed ${file}:`, err);
        throw err;
      }
    }

    console.log("migrate:repair complete");
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
