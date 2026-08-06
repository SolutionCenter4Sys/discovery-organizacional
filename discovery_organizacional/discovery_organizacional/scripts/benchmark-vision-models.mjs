#!/usr/bin/env node
/**
 * Benchmark de modelos OpenAI para importação visual (pipeline completo).
 *
 * Uso:
 *   IMPORT_FIXTURE_PDF_PATH="C:\...\003 Negócios 1.pdf" npm run benchmark-vision
 *   VISION_BENCHMARK_MODELS=gpt-4o,gpt-4o-mini npm run benchmark-vision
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

if (!process.env.OPENAI_API_KEY?.trim()) {
  console.error("OPENAI_API_KEY ausente.");
  process.exit(1);
}

const reference = JSON.parse(
  readFileSync(
    join(ROOT, "src/lib/import/__fixtures__/003-negocios-1-reference-labels.json"),
    "utf-8"
  )
);

const { VISION_BENCHMARK_MODELS } = await import(
  "../src/lib/import/extractors/vision-model.ts"
);
const { scoreExtraction } = await import(
  "../src/lib/import/fidelity/score-extraction.ts"
);
const { extractGraphFromPdfFusion } = await import(
  "../src/lib/import/extractors/pdf-fusion.ts"
);

const envModels = process.env.VISION_BENCHMARK_MODELS?.split(",")
  .map((m) => m.trim())
  .filter(Boolean);
const models = envModels?.length ? envModels : [...VISION_BENCHMARK_MODELS];

const buffer = readFileSync(pdfPath);
const results = [];

console.log(`Benchmark: ${pdfPath}`);
console.log(`Modelos: ${models.join(", ")}\n`);

for (const model of models) {
  process.env.OPENAI_VISION_MODEL = model;
  const started = Date.now();
  let row = { model };

  try {
    const extracted = await extractGraphFromPdfFusion(buffer, "003 Negócios 1.pdf");
    const elapsedMs = Date.now() - started;

    if (!extracted.ok || !extracted.graph) {
      row = { ...row, ok: false, error: extracted.error, elapsedMs };
    } else {
      const score = scoreExtraction(extracted.graph, reference);
      const usage = extracted.graph.visionUsage;
      const costPer1k = usage
        ? (usage.estimated_cost_usd / Math.max(usage.total_tokens, 1)) * 1000
        : null;
      const valueScore =
        usage && usage.estimated_cost_usd > 0
          ? score.total / usage.estimated_cost_usd
          : score.total;

      row = {
        ...row,
        ok: true,
        elapsedMs,
        nodes: extracted.graph.nodes.length,
        edges: extracted.graph.edges.length,
        rhombus: extracted.graph.nodes.filter((n) => n.shape === "rhombus").length,
        score: Number(score.total.toFixed(3)),
        labelRecall: Number(score.labelRecall.toFixed(3)),
        missingLabels: score.missingLabels,
        forbiddenHits: score.forbiddenHits,
        usage,
        valueScore: Number(valueScore.toFixed(0)),
        costPer1kTokensUsd: costPer1k ? Number(costPer1k.toFixed(4)) : null,
        labels: extracted.graph.nodes.map((n) => n.label || "(∅)"),
      };
    }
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

const outPath = join(ROOT, ".planning/vision-model-benchmark.json");

results.sort((a, b) => {
  const av = typeof a.valueScore === "number" ? a.valueScore : -1;
  const bv = typeof b.valueScore === "number" ? b.valueScore : -1;
  return bv - av;
});

const winner = results.find((r) => r.ok && typeof r.valueScore === "number");
const bestQuality = [...results]
  .filter((r) => r.ok && typeof r.score === "number")
  .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))[0];

writeFileSync(
  outPath,
  JSON.stringify(
    {
      pdfPath,
      benchmarkDate: new Date().toISOString().slice(0, 10),
      recommendedModel: winner?.model ?? null,
      bestQualityModel: bestQuality?.model ?? null,
      recommendationRationale:
        winner && bestQuality && winner.model !== bestQuality.model
          ? `Melhor custo-benefício (score/custo): ${winner.model}. Maior score bruto: ${bestQuality.model} (${bestQuality.score}).`
          : null,
      results,
    },
    null,
    2
  ),
  "utf-8"
);
console.log("\n=== RANKING (qualidade / USD) ===");
for (const r of results.filter((r) => r.ok)) {
  console.log(
    `${r.model}: score=${r.score} cost=US$${r.usage?.estimated_cost_usd?.toFixed(4)} value=${r.valueScore}`
  );
}
if (winner) {
  console.log(`\nRecomendado: ${winner.model}`);
}
console.log(`\nRelatório: ${outPath}`);
