/**
 * Spike 003 — processa todos os PDFs em .planning/spikes/fixtures/pdfs/
 */
import { readdirSync, readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const fixturesDir = join(__dirname, "../fixtures/pdfs");
const outDir = join(__dirname, "batch-reports");

mkdirSync(fixturesDir, { recursive: true });
mkdirSync(outDir, { recursive: true });

const { extractPdfVectorGraph } = await import("./pdf-vector-extract.ts");

const files = readdirSync(fixturesDir).filter((f) => f.toLowerCase().endsWith(".pdf"));

if (files.length === 0) {
  console.log(`Nenhum PDF em ${fixturesDir}`);
  console.log("Coloque seus fluxogramas de teste lá e rode novamente.");
  process.exit(0);
}

const summary = [];

for (const file of files) {
  const path = join(fixturesDir, file);
  const buffer = readFileSync(path);
  const result = await extractPdfVectorGraph(buffer);
  const report = { file, ok: result.ok, error: result.error, debug: result.debug, graph: result.graph };
  writeFileSync(join(outDir, `${file}.json`), JSON.stringify(report, null, 2));
  summary.push({
    file,
    ok: result.ok,
    nodes: result.graph?.nodes.length ?? 0,
    edges: result.graph?.edges.length ?? 0,
    warnings: result.graph?.warnings?.length ?? 0,
  });
  console.log(`${file}: ${result.ok ? "OK" : "FAIL"} — ${result.graph?.nodes.length ?? 0} nós, ${result.graph?.edges.length ?? 0} arestas`);
}

writeFileSync(join(outDir, "summary.json"), JSON.stringify(summary, null, 2));
console.log(`\nRelatórios em: ${outDir}`);
