#!/usr/bin/env node
/**
 * Re-aplica SQL de catálogo quando schema_migrations registra migração mas tabela não existe.
 */
import pg from "pg";
import { readFile } from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import { loadEnvFiles } from "./load-env.mjs";
import { getSslConfig, normalizeDatabaseUrl } from "./migration-helpers.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const migrationsDir = path.join(root, "db", "migrations");

const REPAIR = [
  "017_catalog_systems.sql",
  "017_catalog_responsibles.sql",
  "018_02_catalog_backfill_systems.sql",
];

loadEnvFiles(root);

const client = new pg.Client({
  connectionString: normalizeDatabaseUrl(process.env.DATABASE_URL),
  ssl: getSslConfig(),
});
await client.connect();

for (const file of REPAIR) {
  const sql = await readFile(path.join(migrationsDir, file), "utf8");
  console.log(`apply ${file}...`);
  await client.query(sql);
  console.log(`ok ${file}`);
}

await client.end();
console.log("repair complete");
