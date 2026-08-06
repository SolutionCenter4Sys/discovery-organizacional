import { readFileSync } from "node:fs";
import { loadPdfPageContext } from "../../../src/lib/import/extractors/pdf-page-context.ts";

const buf = readFileSync(process.argv[2]);
const ctx = await loadPdfPageContext(buf);
console.log({
  shapes: ctx.shapes.length,
  filled: ctx.shapes.filter((s) => s.filled).length,
  lines: ctx.lines.length,
  texts: ctx.texts.length,
  viewport: ctx.viewport,
  sampleBboxes: ctx.shapes.slice(0, 8).map((s) => ({ ...s.bbox, filled: s.filled })),
});
