#!/usr/bin/env node
/**
 * Extrai draft golden via pipeline de produção (sem Vitest).
 * Uso:
 *   IMPORT_FIXTURE_PDF_PATH="C:\...\003 Negócios (1).pdf" node scripts/extract-golden-production.mjs
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadEnvFiles } from "./load-env.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
loadEnvFiles(ROOT);

const pdfPath = process.env.IMPORT_FIXTURE_PDF_PATH;
if (!pdfPath || !existsSync(pdfPath)) {
  console.error(
    "IMPORT_FIXTURE_PDF_PATH ausente ou arquivo não encontrado."
  );
  process.exit(1);
}
if (!process.env.OPENAI_API_KEY?.trim()) {
  console.error("OPENAI_API_KEY ausente.");
  process.exit(1);
}

const { extractGraphFromPdf } = await import(
  "../src/lib/import/extractors/pdf-hybrid.ts"
);

const buffer = readFileSync(pdfPath);
const extracted = await extractGraphFromPdf(buffer, "003 Negócios 1.pdf");

if (!extracted.ok || !extracted.graph) {
  console.error("Extração falhou:", extracted.error ?? "sem grafo");
  process.exit(1);
}

const draft = {
  meta: {
    version: 1,
    sourceFile: "003 Negócios 1.pdf",
    flowName: "Account Plan",
    curatedAt: new Date().toISOString(),
    curatedBy: "draft-extract",
    notes:
      "Gerado por scripts/extract-golden-production.mjs — revisar antes de promover a golden",
  },
  ...extracted.graph,
};

const outPath = join(
  ROOT,
  "src/lib/import/__fixtures__/003-negocios-account-plan.draft.json"
);
writeFileSync(outPath, JSON.stringify(draft, null, 2), "utf-8");
console.log(`Draft salvo: ${outPath}`);
console.log(
  `Nós: ${draft.nodes.length} | Arestas: ${draft.edges.length} | method: ${draft.method}`
);
