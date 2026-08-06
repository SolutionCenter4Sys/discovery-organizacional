import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const { loadEnvFiles } = await import("../../../scripts/load-env.mjs");
loadEnvFiles(join(__dirname, "../../.."));

const pdfPath =
  process.argv[2] ??
  "c:\\Users\\PedroRobertRezende\\Downloads\\003 Negócios (1).pdf";

const { extractGraphFromPdf } = await import(
  "../../../src/lib/import/extractors/pdf-hybrid.ts"
);

const buffer = readFileSync(pdfPath);
const result = await extractGraphFromPdf(buffer, "smoke.pdf");

console.log(
  JSON.stringify(
    {
      ok: result.ok,
      method: result.graph?.method,
      nodes: result.graph?.nodes.length,
      edges: result.graph?.edges.length,
      sampleLabels: result.graph?.nodes.slice(0, 6).map((n) => n.label || "(vazio)"),
      warnings: result.graph?.warnings?.slice(0, 3),
    },
    null,
    2
  )
);
