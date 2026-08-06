#!/usr/bin/env npx tsx
/**
 * Teste E2E do motor transcript-flow no VTT NPS.
 * Usage: npx tsx scripts/test-transcript-flow-e2e.ts
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "url";
import { loadEnvFiles } from "./load-env.mjs";
import { extractTextFromBuffer } from "../src/lib/documents/extract-text";
import { runTranscriptFlowPipeline } from "../src/lib/flowchart/transcript-flow/run-transcript-flow-pipeline";

const root = join(fileURLToPath(new URL(".", import.meta.url)), "..");

async function main() {
  loadEnvFiles(root);
  const vtt = readFileSync(
    join(root, "src/lib/documents/__fixtures__/teams-gravacao-discovery.vtt")
  );
  const extracted = await extractTextFromBuffer({
    buffer: vtt,
    mimeType: "text/vtt",
    fileName: "teams-gravacao-discovery.vtt",
  });
  if (!extracted.ok) throw new Error("extract failed");

  const result = await runTranscriptFlowPipeline({
    documents: [
      {
        fileName: "teams-gravacao-discovery.vtt",
        extractedText: extracted.text,
      },
    ],
  });

  console.log("Engine:", result.engine);
  console.log("Model:", result.ai_model);
  console.log("Golden:", result.goldenPass ? "PASS ✅" : "FAIL ❌");
  if (result.goldenFailures?.length) {
    console.log("Falhas:", result.goldenFailures.join("; "));
  }
  console.log("Elements:", result.processModel.elements.length);
  console.log(
    "Activities:",
    result.processModel.elements.filter((e) => e.kind === "activity").length
  );
  console.log(
    "Gateways:",
    result.processModel.elements.filter((e) => e.kind === "gateway_exclusive")
      .length
  );
  console.log("Experts:", result.processModel.meta.processExperts.join(", "));
  console.log("\n--- Mermaid (15 linhas) ---");
  console.log(result.mermaid_definition.split("\n").slice(0, 15).join("\n"));
  process.exit(result.goldenPass ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
