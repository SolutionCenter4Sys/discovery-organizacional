#!/usr/bin/env npx tsx
/**
 * Benchmark multi-modelo: Anthropic vs OpenAI no fluxo NPS VTT.
 * Compara qualidade (golden eval) e custo estimado.
 *
 * Usage: npm run benchmark:transcript-models
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "url";
import { loadEnvFiles } from "./load-env.mjs";
import { extractTextFromBuffer } from "../src/lib/documents/extract-text";
import { parseMeetingTranscript } from "../src/lib/flowchart/transcript-flow/parse-meeting-transcript";
import { extractProcessModelFromTranscript } from "../src/lib/flowchart/transcript-flow/process-model-extractor";
import { enforceBpmnProcessModel } from "../src/lib/flowchart/transcript-flow/bpmn-enforcer";
import { processModelToMermaid } from "../src/lib/flowchart/transcript-flow/process-model-to-mermaid";
import {
  evaluateAgainstGolden,
  metricsFromMermaid,
} from "../src/lib/flowchart/transcript-flow/eval-metrics";
import {
  ANTHROPIC_BENCHMARK_MODELS,
  estimateModelCostUsd,
  OPENAI_BENCHMARK_MODELS,
  type TranscriptFlowProvider,
} from "../src/lib/flowchart/transcript-flow/transcript-flow-env";
import golden from "../src/lib/flowchart/transcript-flow/__fixtures__/nps-vtt-golden.json";
import { sanitizeMermaid } from "../src/lib/mermaid-bpm";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const root = join(__dirname, "..");

interface ModelRunResult {
  provider: TranscriptFlowProvider;
  model: string;
  goldenPass: boolean;
  failures: string[];
  metrics: ReturnType<typeof metricsFromMermaid>;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  latencyMs: number;
  activityCount: number;
  gatewayCount: number;
}

async function runModel(
  provider: TranscriptFlowProvider,
  model: string,
  transcript: ReturnType<typeof parseMeetingTranscript>
): Promise<ModelRunResult | null> {
  const start = Date.now();
  try {
    const extracted = await extractProcessModelFromTranscript(transcript, {
      provider,
      model,
      fileName: "teams-gravacao-discovery.vtt",
    });
    const enforced = enforceBpmnProcessModel(extracted.model);
    const mermaid = sanitizeMermaid(processModelToMermaid(enforced));
    const evalResult = evaluateAgainstGolden(mermaid, golden);
    const latencyMs = Date.now() - start;

    const inputTokens = extracted.inputTokens || Math.ceil(1659 / 4);
    const outputTokens = extracted.outputTokens || 1500;
    const costUsd = estimateModelCostUsd(model, inputTokens, outputTokens);

    return {
      provider,
      model,
      goldenPass: evalResult.pass,
      failures: evalResult.failures,
      metrics: evalResult.metrics,
      inputTokens,
      outputTokens,
      costUsd,
      latencyMs,
      activityCount: evalResult.metrics.activityCount,
      gatewayCount: evalResult.metrics.gatewayCount,
    };
  } catch (err) {
    console.error(`  ✗ ${provider}/${model}:`, err instanceof Error ? err.message : err);
    return null;
  }
}

async function main() {
  loadEnvFiles(root);

  const hasOpenAI = Boolean(process.env.OPENAI_API_KEY?.trim());
  const hasAnthropic = Boolean(process.env.ANTHROPIC_API_KEY?.trim());

  if (!hasOpenAI && !hasAnthropic) {
    console.error("Configure OPENAI_API_KEY e/ou ANTHROPIC_API_KEY no .env");
    process.exit(1);
  }

  const vttPath = join(
    root,
    "src/lib/documents/__fixtures__/teams-gravacao-discovery.vtt"
  );
  const buffer = readFileSync(vttPath);
  const extracted = await extractTextFromBuffer({
    buffer,
    mimeType: "text/vtt",
    fileName: "teams-gravacao-discovery.vtt",
  });
  if (!extracted.ok) {
    console.error("VTT extract failed");
    process.exit(1);
  }

  const transcript = parseMeetingTranscript(extracted.text, "teams-gravacao-discovery.vtt");
  console.log("=== Benchmark Transcript Models (NPS VTT) ===");
  console.log(`Turnos: ${transcript.turns.length} | Chars: ${extracted.text.length}`);
  console.log("");

  const results: ModelRunResult[] = [];

  if (hasAnthropic) {
    for (const model of ANTHROPIC_BENCHMARK_MODELS) {
      console.log(`Rodando Anthropic ${model}...`);
      const r = await runModel("anthropic", model, transcript);
      if (r) results.push(r);
    }
  }

  if (hasOpenAI) {
    for (const model of OPENAI_BENCHMARK_MODELS) {
      console.log(`Rodando OpenAI ${model}...`);
      const r = await runModel("openai", model, transcript);
      if (r) results.push(r);
    }
  }

  if (results.length === 0) {
    console.error("Nenhum modelo completou com sucesso");
    process.exit(1);
  }

  results.sort((a, b) => {
    if (a.goldenPass !== b.goldenPass) return a.goldenPass ? -1 : 1;
    const scoreA = a.metrics.activityCount - a.metrics.activitiesAsGateways * 10;
    const scoreB = b.metrics.activityCount - b.metrics.activitiesAsGateways * 10;
    if (scoreA !== scoreB) return scoreB - scoreA;
    return a.costUsd - b.costUsd;
  });

  console.log("");
  console.log("=== Resultados (ordenado: golden PASS > qualidade > custo) ===");
  console.log("");
  console.log(
    "Modelo".padEnd(22),
    "Pass".padEnd(6),
    "Act".padEnd(5),
    "Gw".padEnd(5),
    "Ratio".padEnd(7),
    "Custo$".padEnd(10),
    "Lat ms"
  );
  console.log("-".repeat(70));

  for (const r of results) {
    console.log(
      `${r.model}`.padEnd(22),
      (r.goldenPass ? "✅" : "❌").padEnd(6),
      String(r.activityCount).padEnd(5),
      String(r.gatewayCount).padEnd(5),
      `${(r.metrics.gatewayRatio * 100).toFixed(0)}%`.padEnd(7),
      r.costUsd.toFixed(4).padEnd(10),
      String(r.latencyMs)
    );
    if (!r.goldenPass && r.failures.length) {
      console.log("  falhas:", r.failures.slice(0, 3).join("; "));
    }
  }

  const best = results[0];
  console.log("");
  console.log(`Recomendado: ${best.provider}/${best.model}`);
  console.log(`  golden=${best.goldenPass} activities=${best.activityCount} gateways=${best.gatewayCount} cost=$${best.costUsd.toFixed(4)}`);

  const outDir = join(root, ".planning/research/v2.7-transcript-flow-engine");
  mkdirSync(outDir, { recursive: true });
  const report = {
    date: new Date().toISOString(),
    fixture: "teams-gravacao-discovery.vtt",
    results,
    recommended: {
      provider: best.provider,
      model: best.model,
      env: {
        TRANSCRIPT_EXTRACTOR_PROVIDER: best.provider,
        TRANSCRIPT_EXTRACTOR_MODEL: best.model,
      },
    },
  };
  writeFileSync(
    join(outDir, "MODEL-BENCHMARK.json"),
    JSON.stringify(report, null, 2)
  );
  console.log("");
  console.log("Relatório salvo: .planning/research/v2.7-transcript-flow-engine/MODEL-BENCHMARK.json");

  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
