#!/usr/bin/env npx tsx
/**
 * Benchmark: motor legado (input-validator + mermaid-generator) vs golden NPS VTT.
 *
 * Usage:
 *   npm run benchmark:transcript-flow
 *   npm run benchmark:transcript-flow -- --legacy-only
 *
 * Requer OPENAI_API_KEY. Opcional ANTHROPIC_API_KEY para fase futura.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "url";
import { loadEnvFiles } from "./load-env.mjs";
import { extractTextFromBuffer } from "../src/lib/documents/extract-text";
import { runInputValidator } from "../src/lib/agents/input-validator";
import { runMermaidGenerator } from "../src/lib/agents/mermaid-generator";
import {
  evaluateAgainstGolden,
  metricsFromMermaid,
} from "../src/lib/flowchart/transcript-flow/eval-metrics";
import golden from "../src/lib/flowchart/transcript-flow/__fixtures__/nps-vtt-golden.json";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const root = join(__dirname, "..");

async function main() {
  loadEnvFiles(root);

  if (!process.env.OPENAI_API_KEY) {
    console.error("OPENAI_API_KEY ausente — benchmark legado requer OpenAI.");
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
    console.error("Falha na extração VTT:", extracted.error);
    process.exit(1);
  }

  console.log("=== Benchmark Transcript Flow ===");
  console.log("Texto extraído:", extracted.text.length, "chars");
  console.log("");

  console.log("--- Motor legado: input-validator + mermaid-generator ---");
  const consolidated = await runInputValidator({
    documentTexts: [
      {
        fileName: "teams-gravacao-discovery.vtt",
        extractedText: extracted.text,
      },
    ],
    freeformInputs: [],
  });

  console.log("ConsolidatedInput.description:", consolidated.description.slice(0, 200), "...");
  console.log("Actors:", consolidated.actors.join(", ") || "(nenhum)");
  console.log("Systems:", consolidated.systems.join(", ") || "(nenhum)");

  const generated = await runMermaidGenerator({
    consolidatedInput: consolidated,
    reviewForm: { questions: [] },
    reviewAnswers: { answers: [], additionalInfo: "" },
  });

  const metrics = metricsFromMermaid(generated.mermaid_definition);
  const evalResult = evaluateAgainstGolden(
    generated.mermaid_definition,
    golden
  );

  console.log("");
  console.log("Métricas:");
  console.log("  Nós:", metrics.totalNodes);
  console.log("  Atividades:", metrics.activityCount);
  console.log("  Gateways:", metrics.gatewayCount);
  console.log("  Gateway ratio:", `${(metrics.gatewayRatio * 100).toFixed(0)}%`);
  console.log("  Atividades como gateway:", metrics.activitiesAsGateways);
  console.log("  Lint errors:", metrics.lintErrors);

  console.log("");
  console.log("Golden eval:", evalResult.pass ? "PASS ✅" : "FAIL ❌");
  if (!evalResult.pass) {
    for (const f of evalResult.failures) {
      console.log("  -", f);
    }
  }

  console.log("");
  console.log("--- Amostra Mermaid (primeiras 15 linhas) ---");
  console.log(
    generated.mermaid_definition.split("\n").slice(0, 15).join("\n")
  );

  process.exit(evalResult.pass ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
