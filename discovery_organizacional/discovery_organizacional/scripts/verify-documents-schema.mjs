#!/usr/bin/env node
/**
 * Verifica colunas de storage em documents e testa INSERT mínimo.
 * Usage: node scripts/verify-documents-schema.mjs
 */
import pg from "pg";
import path from "path";
import { fileURLToPath } from "url";
import { loadEnvFiles } from "./load-env.mjs";
import { getSslConfig, normalizeDatabaseUrl } from "./migration-helpers.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.join(__dirname, "..");

const REQUIRED = ["file_key", "file_size", "mime_type"];

async function main() {
  loadEnvFiles(projectRoot);
  const connectionString = normalizeDatabaseUrl(process.env.DATABASE_URL);
  if (!connectionString) {
    console.error("DATABASE_URL não configurada");
    process.exit(1);
  }

  const client = new pg.Client({
    connectionString,
    ssl: getSslConfig(),
  });
  await client.connect();

  try {
    const { rows } = await client.query(
      `SELECT column_name FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'documents'`
    );
    const names = new Set(rows.map((r) => r.column_name));
    const missing = REQUIRED.filter((c) => !names.has(c));

    if (missing.length > 0) {
      console.error("Colunas ausentes em documents:", missing.join(", "));
      console.error("Execute: npm run migrate");
      process.exit(1);
    }

    console.log("OK — colunas presentes:", REQUIRED.join(", "));

    const proc = await client.query(
      `SELECT id FROM processes ORDER BY created_at DESC LIMIT 1`
    );
    const processId = proc.rows[0]?.id;
    if (!processId) {
      console.log("Sem processo no banco — schema OK, insert não testado");
      return;
    }

    const testKey = `processes/${processId}/verify-schema-test.txt`;
    await client.query(
      `INSERT INTO documents (
         process_id, file_name, file_url, extracted_text, file_key, file_size, mime_type
       ) VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (process_id, file_name) DO UPDATE SET
         extracted_text = EXCLUDED.extracted_text,
         file_key = EXCLUDED.file_key,
         file_size = EXCLUDED.file_size,
         mime_type = EXCLUDED.mime_type`,
      [
        processId,
        "__verify_schema_test.txt",
        "",
        "teste schema",
        testKey,
        12,
        "text/plain",
      ]
    );

    const doc = await client.query(
      `SELECT file_key, file_size, mime_type FROM documents
       WHERE process_id = $1 AND file_name = $2`,
      [processId, "__verify_schema_test.txt"]
    );

    console.log("OK — INSERT com file_key:", doc.rows[0]);

    await client.query(
      `DELETE FROM documents WHERE process_id = $1 AND file_name = $2`,
      [processId, "__verify_schema_test.txt"]
    );
    console.log("OK — cleanup");
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
