#!/usr/bin/env node
/**
 * Extrai draft golden do PDF fixture (D-07).
 * Uso: IMPORT_FIXTURE_PDF_PATH=./path/to.pdf node scripts/extract-golden-fixture.mjs
 *
 * Output: src/lib/import/__fixtures__/003-negocios-account-plan.draft.json
 * Próximo passo: revisão ORG → promover para 003-negocios-account-plan.golden.json
 */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadEnvFiles } from "./load-env.mjs";

const projectRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
loadEnvFiles(projectRoot);

const pdfPath = process.env.IMPORT_FIXTURE_PDF_PATH;
if (!pdfPath || !existsSync(pdfPath)) {
  console.error(
    "IMPORT_FIXTURE_PDF_PATH ausente ou arquivo não encontrado. Defina o caminho absoluto ao PDF fixture."
  );
  process.exit(1);
}

const script = path.join(projectRoot, "scripts", "extract-golden-production.mjs");
const result = spawnSync(process.execPath, [script], {
  stdio: "inherit",
  env: process.env,
  cwd: projectRoot,
});
process.exit(result.status ?? 1);
