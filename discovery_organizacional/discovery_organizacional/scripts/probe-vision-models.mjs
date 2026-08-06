#!/usr/bin/env node
/** Probe rápido: quais modelos aceitam visão + structured parse. */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadEnvFiles } from "./load-env.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
loadEnvFiles(ROOT);

const CANDIDATES = [
  "gpt-5.4-mini",
  "gpt-5.4-nano",
  "gpt-5-mini",
  "gpt-5-nano",
  "gpt-5.2",
  "gpt-5.3-codex",
  "gpt-5-codex-mini",
  "gpt-5.1-codex-mini",
  "gpt-5.2-codex",
  "gpt-5.2-chat-latest",
];

const pdfPath =
  process.env.IMPORT_FIXTURE_PDF_PATH ??
  "C:\\Users\\PedroRobertRezende\\Downloads\\003 Negócios 1.pdf";

const { renderPdfFullPage, isFullPageAvailable } = await import(
  "../src/lib/import/extractors/pdf-strips.ts"
);
const { callVisionGraphAgentOnce } = await import(
  "../src/lib/import/extractors/vision-agent.ts"
);

const buf = readFileSync(pdfPath);
const page = await renderPdfFullPage(buf, 4);
if (!isFullPageAvailable(page)) throw new Error("PyMuPDF indisponível");
const png = Buffer.from(page.b64, "base64");

const out = [];
for (const model of CANDIDATES) {
  const started = Date.now();
  try {
    const r = await callVisionGraphAgentOnce({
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
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    out.push({ model, ok: false, ms: Date.now() - started, error: msg.slice(0, 200) });
  }
}
console.log(JSON.stringify(out, null, 2));
