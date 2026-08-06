#!/usr/bin/env node
/**
 * Brownfield baseline — marca migrations 000–011 como aplicadas sem executar SQL.
 * Usage: npm run migrate:baseline (one-time em bancos com schema legado)
 */
import pg from "pg";
import path from "path";
import { fileURLToPath } from "url";
import { getSslConfig, normalizeDatabaseUrl, runBaseline } from "./migration-helpers.mjs";
import { loadEnvFiles } from "./load-env.mjs";

const projectRoot = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  ".."
);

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
    await runBaseline(client);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
