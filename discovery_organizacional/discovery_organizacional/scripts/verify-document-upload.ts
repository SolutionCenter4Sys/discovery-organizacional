/**
 * Teste de integração local: extração VTT Teams + persistência em documents.
 * Requer DATABASE_URL e STORAGE_BACKEND=filesystem (default).
 * Usage: npx tsx scripts/verify-document-upload.ts
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "url";
import { loadEnvFiles } from "./load-env.mjs";
import { pool } from "../src/lib/db/pool";
import { storeDocumentFromBuffer } from "../src/lib/documents/store-document-from-buffer";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.join(__dirname, "..");

async function main() {
  loadEnvFiles(projectRoot);
  viStubEnv();

  const proc = await pool.query(
    `SELECT id FROM processes ORDER BY created_at DESC LIMIT 1`
  );
  const processId = proc.rows[0]?.id as string | undefined;
  if (!processId) {
    throw new Error("Nenhum processo no banco — crie um processo antes do teste");
  }

  const fixture = path.join(
    projectRoot,
    "src/lib/documents/__fixtures__/teams-gravacao-discovery.vtt"
  );
  const buffer = readFileSync(fixture);
  const fileName = `verify-upload-${Date.now()}.vtt`;

  const result = await storeDocumentFromBuffer({
    processId,
    fileName,
    buffer,
    mimeType: "text/vtt",
  });

  console.log("OK — storeDocumentFromBuffer");
  console.log("  fileKey:", result.fileKey);
  console.log("  textLen:", result.extractedText.length);
  console.log("  preview:", result.extractedText.slice(0, 80).replace(/\n/g, " "));

  const row = await pool.query(
    `SELECT file_key, file_size, mime_type FROM documents
     WHERE process_id = $1 AND file_name = $2`,
    [processId, fileName]
  );
  console.log("OK — row no PostgreSQL:", row.rows[0]);

  await pool.query(
    `DELETE FROM documents WHERE process_id = $1 AND file_name = $2`,
    [processId, fileName]
  );
  console.log("OK — cleanup");
  process.exit(0);
}

function viStubEnv() {
  if (!process.env.STORAGE_BACKEND) {
    process.env.STORAGE_BACKEND = "filesystem";
  }
  if (!process.env.DOCUMENTS_STORAGE_PATH) {
    process.env.DOCUMENTS_STORAGE_PATH = path.join(projectRoot, "data/documents");
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
