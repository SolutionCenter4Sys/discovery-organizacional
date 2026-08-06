#!/usr/bin/env node
/** Debug: visão pura vs pipeline completo */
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

const buffer = readFileSync(pdfPath);
const { extractGraphFromPdfFusion } = await import(
  "../src/lib/import/extractors/pdf-fusion.ts"
);
const { renderPdfFullPage, isFullPageAvailable } = await import(
  "../src/lib/import/extractors/pdf-strips.ts"
);
const { callVisionGraphAgentOnce } = await import(
  "../src/lib/import/extractors/vision-agent.ts"
);
const { llmOutputToImportGraph } = await import(
  "../src/lib/import/extractors/post-process.ts"
);

for (const scale of [4, 5, 6]) {
  const page = await renderPdfFullPage(buffer, scale);
  if (!isFullPageAvailable(page)) continue;
  const png = Buffer.from(page.b64, "base64");
  console.log(`scale=${scale} image=${page.width}x${page.height} bytes=${png.length}`);
  const llm = await callVisionGraphAgentOnce({
    imageBuffer: png,
    mimeType: "image/png",
    fileName: "003 Negócios 1.pdf",
  });
  const graph = llmOutputToImportGraph(llm);
  console.log(
    `  raw vision: nodes=${graph.nodes.length} edges=${graph.edges.length}`
  );
  console.log(
    `  labels: ${graph.nodes.map((n) => n.label || "(∅)").join(" | ")}`
  );
}

const full = await extractGraphFromPdfFusion(buffer, "003 Negócios 1.pdf");
writeFileSync(
  join(ROOT, ".planning/debug-fusion-output.json"),
  JSON.stringify(full.graph, null, 2)
);
console.log(
  "pipeline:",
  full.ok ? `${full.graph?.nodes.length} nodes` : full.error
);
