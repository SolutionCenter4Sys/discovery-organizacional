/** Roda vision isolado (evita conflito pdfjs worker após spike). */
import { readFileSync, writeFileSync } from "node:fs";
import { basename, join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const { loadEnvFiles } = await import("../../../scripts/load-env.mjs");
loadEnvFiles(join(__dirname, "../../.."));

const pdfPath = process.argv[2];
if (!pdfPath) {
  console.error("Usage: npx tsx run-vision-isolated.mjs <pdf>");
  process.exit(1);
}

const { extractGraphFromPdf } = await import("../../../src/lib/import/extractors/pdf-vision.ts");
const buffer = readFileSync(pdfPath);
const t0 = Date.now();
const result = await extractGraphFromPdf(buffer, basename(pdfPath));
const out = {
  ok: result.ok,
  error: result.error,
  ms: Date.now() - t0,
  nodes: result.graph?.nodes.length ?? 0,
  edges: result.graph?.edges.length ?? 0,
  sampleLabels: result.graph?.nodes.slice(0, 15).map((n) => n.label || "(vazio)"),
  graph: result.graph,
};
writeFileSync(process.argv[3] ?? "vision-out.json", JSON.stringify(out, null, 2));
console.log(JSON.stringify({ ok: out.ok, nodes: out.nodes, edges: out.edges, ms: out.ms, sampleLabels: out.sampleLabels }, null, 2));
if (!result.ok) process.exit(1);
