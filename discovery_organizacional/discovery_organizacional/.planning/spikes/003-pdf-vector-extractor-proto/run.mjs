/**
 * Spike 003 — runner CLI + comparação com fixture SVG→PDF sintético.
 * Uso:
 *   npx tsx .planning/spikes/003-pdf-vector-extractor-proto/run.mjs [caminho.pdf]
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));

async function main() {
  const argPath = process.argv[2];
  const defaultPdf = join(__dirname, "../001-pdfjs-operator-probe/synthetic-flow.pdf");

  let pdfPath = argPath ? resolve(argPath) : defaultPdf;

  if (!existsSync(pdfPath)) {
    console.log("Gerando PDF sintético via spike 001...");
    await import("../001-pdfjs-operator-probe/probe.mjs");
    pdfPath = defaultPdf;
  }

  const { extractPdfVectorGraph } = await import("./pdf-vector-extract.ts");
  const buffer = readFileSync(pdfPath);
  const result = await extractPdfVectorGraph(buffer);

  const outPath = join(__dirname, "extract-report.json");
  writeFileSync(
    outPath,
    JSON.stringify(
      {
        file: pdfPath,
        ok: result.ok,
        error: result.error,
        debug: result.debug,
        graph: result.graph,
      },
      null,
      2
    )
  );

  console.log("\n=== Spike 003: PDF Vector Extractor ===\n");
  console.log(`Arquivo: ${pdfPath}`);
  console.log(`OK: ${result.ok}`);
  if (result.error) console.log(`Erro: ${result.error}`);
  if (result.debug) console.log("Debug:", result.debug);
  if (result.graph) {
    console.log(`Nós: ${result.graph.nodes.length}`);
    console.log(`Arestas: ${result.graph.edges.length}`);
    for (const n of result.graph.nodes) {
      console.log(`  [${n.shape}] "${n.label || "(vazio)"}"`);
    }
    for (const e of result.graph.edges) {
      console.log(`  ${e.source} → ${e.target}`);
    }
    if (result.graph.warnings?.length) {
      console.log("Avisos:", result.graph.warnings);
    }
  }
  console.log(`\nRelatório: ${outPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
