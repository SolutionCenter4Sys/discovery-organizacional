#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadEnvFiles } from "./load-env.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
loadEnvFiles(ROOT);

const CANDIDATES = [
  "claude-sonnet-4-20250514",
  "claude-3-7-sonnet-20250219",
  "claude-haiku-4-5-20251001",
  "claude-3-5-haiku-20241022",
  "claude-opus-4-20250514",
  "claude-sonnet-4-6",
];

const pdfPath =
  process.env.IMPORT_FIXTURE_PDF_PATH ??
  "C:\\Users\\PedroRobertRezende\\Downloads\\003 Negócios 1.pdf";

const { renderPdfFullPage, isFullPageAvailable } = await import(
  "../src/lib/import/extractors/pdf-strips.ts"
);
const { callAnthropicVisionGraphAgentOnce } = await import(
  "../src/lib/import/extractors/vision-agent-anthropic.ts"
);

const buf = readFileSync(pdfPath);
const page = await renderPdfFullPage(buf, 4);
const png = Buffer.from(page.b64, "base64");

const out = [];
for (const model of CANDIDATES) {
  const started = Date.now();
  try {
    const r = await callAnthropicVisionGraphAgentOnce({
      imageBuffer: png,
      mimeType: "image/png",
      fileName: "probe.pdf",
      model,
    });
    out.push({
      model,
      ok: true,
      ms: Date.now() - started,
      nodes: r.graph.nodes.length,
      tokens: r.usage.total_tokens,
      costUsd: r.usage.estimated_cost_usd,
    });
  } catch (err) {
    out.push({
      model,
      ok: false,
      ms: Date.now() - started,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}
console.log(JSON.stringify(out, null, 2));
