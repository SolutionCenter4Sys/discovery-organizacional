#!/usr/bin/env node
import pg from "pg";
import { readFile } from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import { loadEnvFiles } from "./load-env.mjs";
import { getSslConfig, normalizeDatabaseUrl } from "./migration-helpers.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
loadEnvFiles(root);

const client = new pg.Client({
  connectionString: normalizeDatabaseUrl(process.env.DATABASE_URL),
  ssl: getSslConfig(),
});
await client.connect();

for (const t of ["catalog_areas", "catalog_systems", "catalog_responsibles"]) {
  try {
    const r = await client.query(`SELECT COUNT(*)::int AS n FROM ${t}`);
    console.log(`${t}: ${r.rows[0].n} rows`);
  } catch (e) {
    console.log(`${t}: MISSING (${e.message})`);
  }
}

const { rows: applied } = await client.query(
  `SELECT version FROM schema_migrations WHERE version LIKE '017%' OR version LIKE '018%' ORDER BY version`
);
console.log("schema_migrations:", applied.map((r) => r.version).join(", "));

await client.end();
