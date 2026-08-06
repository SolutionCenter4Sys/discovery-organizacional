#!/usr/bin/env node
/**
 * Benchmark Anthropic Claude — pipeline PDF fusion equivalente ao OpenAI.
 *
 * Uso:
 *   npm run benchmark-anthropic
 *   ANTHROPIC_BENCHMARK_MODELS=claude-sonnet-4-20250514 npm run benchmark-anthropic
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadEnvFiles } from "./load-env.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
loadEnvFiles(ROOT);

const pdfPath =
  process.env.IMPORT_FIXTURE_PDF_PATH ??
  "C:\\Users\\PedroRobertRezende\\Downloads\\003 Negócios 1.pdf";

if (!existsSync(pdfPath)) {
  console.error("PDF não encontrado:", pdfPath);
  process.exit(1);
}
if (!process.env.ANTHROPIC_API_KEY?.trim()) {
  console.error("ANTHROPIC_API_KEY ausente.");
  process.exit(1);
}

const reference = JSON.parse(
  readFileSync(
    join(ROOT, "src/lib/import/__fixtures__/003-negocios-1-reference-labels.json"),
    "utf-8"
  )
);

const { ANTHROPIC_BENCHMARK_MODELS } = await import(
  "../src/lib/import/extractors/vision-agent-anthropic.ts"
);
const { scoreExtraction } = await import(
  "../src/lib/import/fidelity/score-extraction.ts"
);
const { callAnthropicVisionGraphAgentOnce } = await import(
  "../src/lib/import/extractors/vision-agent-anthropic.ts"
);
const { renderPdfFullPage, isFullPageAvailable } = await import(
  "../src/lib/import/extractors/pdf-strips.ts"
);
const { llmOutputToImportGraph } = await import(
  "../src/lib/import/extractors/post-process.ts"
);
const {
  stripContextualFlowNodes,
  fuseLabelsByBbox,
  fuseLabelsByText,
  dropSpuriousNodes,
} = await import("../src/lib/import/extractors/pdf-fusion-merge.ts");
const { segregateContextualTexts } = await import(
  "../src/lib/import/extractors/pdf-fusion-segregate.ts"
);
const { extractPdfSpansWithPyMuPDF, isPyMuPdfAvailable } = await import(
  "../src/lib/import/extractors/pdf-pymupdf-spans.ts"
);

const envModels = process.env.ANTHROPIC_BENCHMARK_MODELS?.split(",")
  .map((m) => m.trim())
  .filter(Boolean);
const models = envModels?.length ? envModels : [...ANTHROPIC_BENCHMARK_MODELS];

const buffer = readFileSync(pdfPath);
const page = await renderPdfFullPage(buffer, 4);
if (!isFullPageAvailable(page)) {
  console.error("PyMuPDF indisponível.");
  process.exit(1);
}
const png = Buffer.from(page.b64, "base64");
const spansResult = await extractPdfSpansWithPyMuPDF(buffer);
const PAGE_SCALE = 4;

async function runPipeline(model) {
  const vision = await callAnthropicVisionGraphAgentOnce({
    imageBuffer: png,
    mimeType: "image/png",
    fileName: "003 Negócios 1.pdf",
    model,
  });

  let graph = llmOutputToImportGraph(vision.graph, { pageCount: spansResult?.pageCount ?? 1 });
  graph.method = "pdf-fusion";
  graph.visionUsage = vision.usage;
  graph = stripContextualFlowNodes(graph);

  if (isPyMuPdfAvailable(spansResult) && spansResult?.spans) {
    graph = fuseLabelsByBbox(graph, spansResult.spans, PAGE_SCALE).graph;
    graph = fuseLabelsByText(graph, spansResult.spans).graph;
    graph = segregateContextualTexts(graph, spansResult.spans).graph;
  }

  graph = dropSpuriousNodes(graph);
  return graph;
}

const results = [];
console.log(`Benchmark Anthropic: ${pdfPath}`);
console.log(`Modelos: ${models.join(", ")}\n`);

for (const model of models) {
  const started = Date.now();
  let row = { model, provider: "anthropic" };

  try {
    const graph = await runPipeline(model);
    const elapsedMs = Date.now() - started;
    const score = scoreExtraction(graph, reference);
    const usage = graph.visionUsage;
    const valueScore =
      usage && usage.estimated_cost_usd > 0
        ? score.total / usage.estimated_cost_usd
        : score.total;

    row = {
      ...row,
      ok: true,
      elapsedMs,
      nodes: graph.nodes.length,
      edges: graph.edges.length,
      rhombus: graph.nodes.filter((n) => n.shape === "rhombus").length,
      score: Number(score.total.toFixed(3)),
      labelRecall: Number(score.labelRecall.toFixed(3)),
      missingLabels: score.missingLabels,
      forbiddenHits: score.forbiddenHits,
      usage,
      valueScore: Number(valueScore.toFixed(0)),
      costPerImportUsd: usage ? Number(usage.estimated_cost_usd.toFixed(5)) : null,
      labels: graph.nodes.map((n) => n.label || "(∅)"),
    };
  } catch (err) {
    row = {
      ...row,
      ok: false,
      error: err instanceof Error ? err.message : String(err),
      elapsedMs: Date.now() - started,
    };
  }

  results.push(row);
  console.log(JSON.stringify(row, null, 2));
  console.log("---");
}

results.sort((a, b) => {
  const av = typeof a.valueScore === "number" ? a.valueScore : -1;
  const bv = typeof b.valueScore === "number" ? b.valueScore : -1;
  return bv - av;
});

const bestQuality = [...results]
  .filter((r) => r.ok)
  .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))[0];
const winner = results.find((r) => r.ok && typeof r.valueScore === "number");

const gpt52 = {
  model: "gpt-5.2",
  provider: "openai",
  score: 0.888,
  costPerImportUsd: 0.0158,
  valueScore: 56,
  note: "Referência do benchmark OpenAI (26/06/2026)",
};

const outPath = join(ROOT, ".planning/anthropic-vision-benchmark.json");
writeFileSync(
  outPath,
  JSON.stringify(
    {
      pdfPath,
      benchmarkDate: new Date().toISOString().slice(0, 10),
      recommendedModel: winner?.model ?? null,
      bestQualityModel: bestQuality?.model ?? null,
      openAiReference: gpt52,
      costComparisonNote:
        "Custo Anthropic = input_tokens×$/M_in + output_tokens×$/M_out. GPT-5.2 ref: $1.75/M in, $14/M out.",
      results,
    },
    null,
    2
  ),
  "utf-8"
);

console.log("\n=== RANKING ANTHROPIC (score / USD) ===");
for (const r of results.filter((r) => r.ok)) {
  console.log(
    `${r.model}: score=${r.score} cost=US$${r.costPerImportUsd} value=${r.valueScore}`
  );
}
if (winner) {
  console.log(`\nRecomendado Anthropic: ${winner.model}`);
}
console.log(`\nReferência OpenAI gpt-5.2: score=${gpt52.score} cost=US$${gpt52.costPerImportUsd}`);
console.log(`Relatório: ${outPath}`);
