/**
 * Regressão em lote do import PDF híbrido (vetor → confiança → vision).
 *
 * Uso:
 *   npm run regression:pdf-import
 *   IMPORT_FIXTURE_PDFS_DIR=C:\...\Downloads npm run regression:pdf-import
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadEnvFiles } from "./load-env.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
loadEnvFiles(root);

const manifest = JSON.parse(
  readFileSync(
    join(root, "src/lib/import/__fixtures__/pdf-vector-regression.manifest.json"),
    "utf8"
  )
);

const { resolvePdfFixturePath } = await import(
  "../src/lib/import/fidelity/resolve-pdf-fixture-path.ts"
);
const { extractGraphFromPdf } = await import(
  "../src/lib/import/extractors/pdf-hybrid.ts"
);
const { validateTopology } = await import(
  "../src/lib/import/fidelity/validate-topology.ts"
);

const outDir = join(root, ".planning/reports/pdf-regression");
mkdirSync(outDir, { recursive: true });

const rows = [];
let failed = 0;

for (const spec of manifest.fixtures) {
  const pdfPath = resolvePdfFixturePath(spec.fileName);
  if (!pdfPath) {
    rows.push({ id: spec.id, fileName: spec.fileName, status: "skipped", reason: "PDF não encontrado" });
    continue;
  }

  const t0 = Date.now();
  try {
    const buffer = readFileSync(pdfPath);
    const extracted = await extractGraphFromPdf(buffer, spec.fileName);
    const ms = Date.now() - t0;

    if (!extracted.ok || !extracted.graph) {
      failed++;
      rows.push({
        id: spec.id,
        fileName: spec.fileName,
        status: "fail",
        ms,
        error: extracted.error ?? "sem grafo",
      });
      continue;
    }

    const graph = extracted.graph;
    const topology = validateTopology(graph);
    const labeled = graph.nodes.filter((n) => n.label.trim().length >= 3).length;
    const labels = graph.nodes.map((n) => n.label);

    const checks = {
      nodes: graph.nodes.length >= spec.minNodes,
      edges: graph.edges.length >= spec.minEdges,
      labeled: labeled >= spec.minLabeledNodes,
      topology: topology.ok,
      method:
        !spec.preferredMethod || graph.method === spec.preferredMethod,
      mustHaveLabels: spec.mustHaveLabels.every((needle) =>
        labels.some((l) => l.toLowerCase().includes(needle.toLowerCase()))
      ),
    };

    const pass = Object.values(checks).every(Boolean);
    if (!pass) failed++;

    rows.push({
      id: spec.id,
      fileName: spec.fileName,
      status: pass ? "pass" : "fail",
      ms,
      method: graph.method,
      nodes: graph.nodes.length,
      edges: graph.edges.length,
      labeled,
      checks,
      sampleLabels: labels.slice(0, 6),
      warnings: graph.warnings?.slice(0, 4) ?? [],
    });
  } catch (err) {
    failed++;
    rows.push({
      id: spec.id,
      fileName: spec.fileName,
      status: "fail",
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

const report = {
  generatedAt: new Date().toISOString(),
  openAiConfigured: Boolean(process.env.OPENAI_API_KEY?.trim()),
  summary: {
    total: manifest.fixtures.length,
    pass: rows.filter((r) => r.status === "pass").length,
    fail: rows.filter((r) => r.status === "fail").length,
    skipped: rows.filter((r) => r.status === "skipped").length,
  },
  rows,
};

const outPath = join(outDir, `${report.generatedAt.slice(0, 10)}.json`);
writeFileSync(outPath, JSON.stringify(report, null, 2));

console.log(JSON.stringify(report.summary, null, 2));
for (const row of rows) {
  const tag = row.status.toUpperCase().padEnd(7);
  const detail =
    row.status === "skipped"
      ? row.reason
      : `${row.method ?? "-"} n=${row.nodes ?? 0} e=${row.edges ?? 0} (${row.ms ?? 0}ms)`;
  console.log(`  ${tag} ${row.id}: ${detail}`);
}
console.log(`\nRelatório: ${outPath}`);

process.exit(failed > 0 ? 1 : 0);
