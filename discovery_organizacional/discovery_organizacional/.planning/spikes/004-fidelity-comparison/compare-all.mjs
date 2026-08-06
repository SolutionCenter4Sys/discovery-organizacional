/**
 * Compara todas as estratégias de extração nos PDFs do usuário.
 * Uso: npx tsx .planning/spikes/004-fidelity-comparison/compare-all.mjs
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { validateTopology } from "../../../src/lib/import/fidelity/validate-topology.ts";
import {
  filterFlowTexts,
  loadPdfPageContext,
  scoreGraph,
} from "./pdf-page-context.ts";
import { extractRect19Only } from "./strategies/rect19-only.ts";
import { extractBezierCtm } from "./strategies/bezier-ctm.ts";
import { extractTextCluster } from "./strategies/text-cluster.ts";
import { extractGeoText } from "./strategies/geo-text.ts";
import { extractVision } from "./strategies/vision.ts";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = join(__dirname, "reports");
mkdirSync(outDir, { recursive: true });

const PDFS = [
  "c:\\Users\\PedroRobertRezende\\Downloads\\003 Negócios 1.pdf",
  "c:\\Users\\PedroRobertRezende\\Downloads\\003 Negócios (1).pdf",
  "c:\\Users\\PedroRobertRezende\\Downloads\\004 Solution Center (1) (1).pdf",
  "c:\\Users\\PedroRobertRezende\\Downloads\\009 Delivery (1).pdf",
];

const VECTOR_STRATEGIES = [
  { id: "rect19-only", name: "A: rect19 (baseline spike 003)", fn: extractRect19Only },
  { id: "bezier-ctm", name: "B: bezier + CTM", fn: extractBezierCtm },
  { id: "text-cluster", name: "C: text-cluster", fn: extractTextCluster },
  { id: "geo-text", name: "D: geo + text híbrido", fn: extractGeoText },
];

function compositeScore(metrics, expectedNodes) {
  const nodes = Number(metrics.nodes);
  const edges = Number(metrics.edges);
  const labelCoverage = Number(metrics.labelCoverage);
  const edgeLineRatio = Number(metrics.edgeLineRatio);
  const rawLines = Number(metrics.rawLines);

  const nodeRatio = expectedNodes > 0 ? Math.min(nodes / expectedNodes, 1.5) / 1.5 : 0;
  const edgeRatio = rawLines > 0 ? Math.min(edges / Math.max(rawLines * 0.15, 3), 1) : edges > 0 ? 0.5 : 0;
  const label = Math.min(labelCoverage, 1);
  const lineSnap = Math.min(edgeLineRatio * 2, 1);

  return Math.round((nodeRatio * 0.4 + edgeRatio * 0.25 + label * 0.2 + lineSnap * 0.15) * 100) / 100;
}

const allResults = [];

for (const pdfPath of PDFS) {
  const fileName = basename(pdfPath);
  const buffer = readFileSync(pdfPath);
  const ctx = await loadPdfPageContext(buffer);
  const flowTexts = filterFlowTexts(ctx.texts);
  const expectedNodes = Math.max(
    Math.round(flowTexts.length / 4),
    ctx.shapes.filter((s) => s.filled).length,
    5
  );

  console.log(`\n${"=".repeat(60)}\n${fileName}`);
  console.log(
    `Contexto: ${flowTexts.length} textos fluxo | ${ctx.shapes.length} shapes | ${ctx.lines.length} linhas | expect ~${expectedNodes} nós`
  );

  const fileResults = {
    file: fileName,
    context: {
      flowTexts: flowTexts.length,
      rawShapes: ctx.shapes.length,
      rawLines: ctx.lines.length,
      expectedNodes,
    },
    strategies: [],
  };

  for (const strat of VECTOR_STRATEGIES) {
    const t0 = Date.now();
    try {
      const graph = await strat.fn(buffer);
      const topology = validateTopology(graph);
      const metrics = scoreGraph(graph, ctx, strat.id);
      const score = compositeScore(metrics, expectedNodes);
      const sampleLabels = graph.nodes.slice(0, 8).map((n) => n.label || "(vazio)");

      const row = {
        id: strat.id,
        name: strat.name,
        ok: true,
        ms: Date.now() - t0,
        score,
        metrics,
        topologyOk: topology.ok,
        topologyWarnings: topology.warnings.length,
        sampleLabels,
        graph,
      };
      fileResults.strategies.push(row);
      console.log(
        `  ${strat.id.padEnd(14)} score=${score.toFixed(2)} nodes=${metrics.nodes} edges=${metrics.edges} labels=${metrics.labeledNodes} (${Date.now() - t0}ms)`
      );
    } catch (err) {
      fileResults.strategies.push({
        id: strat.id,
        name: strat.name,
        ok: false,
        error: err instanceof Error ? err.message : String(err),
        ms: Date.now() - t0,
      });
      console.log(`  ${strat.id.padEnd(14)} FAIL: ${err instanceof Error ? err.message : err}`);
    }
  }

  console.log(`  ${"vision".padEnd(14)} rodando gpt-4o (pode levar ~60s)...`);
  const tv0 = Date.now();
  try {
    const graph = await extractVision(buffer, fileName);
    const topology = validateTopology(graph);
    const metrics = scoreGraph(graph, ctx, "vision");
    const score = compositeScore(metrics, expectedNodes);
    const row = {
      id: "vision",
      name: "E: raster + gpt-4o (produção)",
      ok: true,
      ms: Date.now() - tv0,
      score,
      metrics,
      topologyOk: topology.ok,
      topologyWarnings: topology.warnings.length,
      sampleLabels: graph.nodes.slice(0, 8).map((n) => n.label || "(vazio)"),
      graph,
    };
    fileResults.strategies.push(row);
    console.log(
      `  vision         score=${score.toFixed(2)} nodes=${metrics.nodes} edges=${metrics.edges} labels=${metrics.labeledNodes} (${Date.now() - tv0}ms)`
    );
  } catch (err) {
    fileResults.strategies.push({
      id: "vision",
      ok: false,
      error: err instanceof Error ? err.message : String(err),
      ms: Date.now() - tv0,
    });
    console.log(`  vision         FAIL: ${err instanceof Error ? err.message : err}`);
  }

  writeFileSync(join(outDir, `${fileName}.json`), JSON.stringify(fileResults, null, 2));
  allResults.push(fileResults);
}

const ranking = {};
for (const file of allResults) {
  const sorted = [...file.strategies]
    .filter((s) => s.ok)
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  ranking[file.file] = sorted.map((s, i) => ({
    rank: i + 1,
    id: s.id,
    score: s.score,
    nodes: s.metrics?.nodes,
    edges: s.metrics?.edges,
  }));
}

const summary = { generatedAt: new Date().toISOString(), files: allResults, ranking };
writeFileSync(join(outDir, "SUMMARY.json"), JSON.stringify(summary, null, 2));

console.log(`\n${"=".repeat(60)}\nRANKING POR ARQUIVO`);
for (const [file, ranks] of Object.entries(ranking)) {
  console.log(`\n${file}:`);
  for (const r of ranks) {
    console.log(`  #${r.rank} ${r.id} — score ${r.score} (${r.nodes}n/${r.edges}e)`);
  }
}
console.log(`\nRelatórios: ${outDir}`);
