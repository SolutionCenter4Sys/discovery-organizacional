#!/usr/bin/env node
/** One-shot org seed for dev — prints ORG_ID for .env */
import pg from "pg";
import path from "path";
import { fileURLToPath } from "url";
import { getSslConfig, normalizeDatabaseUrl, ensureDefaultOrganization } from "./migration-helpers.mjs";
import { loadEnvFiles } from "./load-env.mjs";

const projectRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
loadEnvFiles(projectRoot);

const connectionString = normalizeDatabaseUrl(process.env.DATABASE_URL);
if (!connectionString) {
  console.error("DATABASE_URL não configurada");
  process.exit(1);
}

const client = new pg.Client({ connectionString, ssl: getSslConfig() });
await client.connect();
const orgId = await ensureDefaultOrganization(client);
await client.end();
console.log(`ORG_ID=${orgId}`);
