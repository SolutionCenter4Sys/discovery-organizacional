#!/usr/bin/env node
/**
 * Optional re-run: upsert catalog_systems from reactflow_json node data.systems[].
 * Requires DATABASE_URL and ORG_ID in .env
 */
import pg from "pg";
import path from "path";
import { fileURLToPath } from "url";
import { getSslConfig, normalizeDatabaseUrl } from "./migration-helpers.mjs";
import { loadEnvFiles } from "./load-env.mjs";

const projectRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
loadEnvFiles(projectRoot);

const connectionString = normalizeDatabaseUrl(process.env.DATABASE_URL);
const orgId = process.env.ORG_ID?.trim();

if (!connectionString || !orgId) {
  console.error("DATABASE_URL e ORG_ID são obrigatórios");
  process.exit(1);
}

const client = new pg.Client({ connectionString, ssl: getSslConfig() });
await client.connect();

const { rows: flowRows } = await client.query(
  `SELECT reactflow_json FROM process_flowcharts WHERE status <> 'superseded' AND reactflow_json IS NOT NULL`
);

const names = new Set();
for (const row of flowRows) {
  const json = row.reactflow_json;
  const nodes = json?.nodes ?? [];
  for (const node of nodes) {
    const systems = node?.data?.systems;
    if (!Array.isArray(systems)) continue;
    for (const s of systems) {
      const trimmed = String(s).trim();
      if (trimmed) names.add(trimmed);
    }
  }
}

let inserted = 0;
for (const name of names) {
  const { rowCount } = await client.query(
    `INSERT INTO catalog_systems (organization_id, name)
     SELECT $1, $2
     WHERE NOT EXISTS (
       SELECT 1 FROM catalog_systems
       WHERE organization_id = $1 AND lower(trim(name)) = lower(trim($2))
     )`,
    [orgId, name]
  );
  inserted += rowCount ?? 0;
}

await client.end();
console.log(`catalog-backfill: ${inserted} new system(s) from reactflow_json`);
