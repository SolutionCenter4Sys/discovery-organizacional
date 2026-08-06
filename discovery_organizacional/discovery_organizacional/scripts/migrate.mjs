#!/usr/bin/env node
/**
 * Versioned migration runner — applies pending SQL files from db/migrations/.
 * Detecta brownfield (schema legado sem 000–011 em schema_migrations) e
 * registra baseline automaticamente antes de aplicar pendentes (ex.: 012).
 * Usage: npm run migrate
 */
import { readdir, readFile } from "fs/promises";
import pg from "pg";
import path from "path";
import { fileURLToPath } from "url";
import { getSslConfig, normalizeDatabaseUrl, runMigrations } from "./migration-helpers.mjs";
import { loadEnvFiles } from "./load-env.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.join(__dirname, "..");
const migrationsDir = path.join(projectRoot, "db", "migrations");

const fs = {
  readdir,
  readFile: (filePath, enc) => readFile(filePath, enc),
};

async function main() {
  loadEnvFiles(projectRoot);

  const connectionString = normalizeDatabaseUrl(process.env.DATABASE_URL);
  if (!connectionString) {
    console.error(
      "DATABASE_URL não configurada. Defina no shell ou em .env / .env.local na raiz do projeto."
    );
    process.exit(1);
  }

  const client = new pg.Client({
    connectionString,
    ssl: getSslConfig(),
  });

  await client.connect();

  try {
    await runMigrations(client, migrationsDir, fs);
  } catch {
    process.exit(1);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
