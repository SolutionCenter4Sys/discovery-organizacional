import { readFileSync } from "node:fs";
import { extractPdfVectorGraph } from "../../../src/lib/import/extractors/pdf-vector.ts";
import { computePdfVectorConfidence, shouldFallbackVision } from "../../../src/lib/import/extractors/pdf-confidence.ts";
import { filterFlowTexts } from "../../../src/lib/import/extractors/pdf-page-context.ts";

const buf = readFileSync(process.argv[2]);
const r = await extractPdfVectorGraph(buf);
if (!r.ok || !r.graph || !r.context) throw new Error(r.error);
const ft = filterFlowTexts(r.context.texts).length;
const conf = computePdfVectorConfidence(r.graph, r.context.lines.length, ft);
console.log({
  nodes: r.graph.nodes.length,
  edges: r.graph.edges.length,
  flowTexts: ft,
  lines: r.context.lines.length,
  conf,
  fallback: shouldFallbackVision(conf),
  labels: r.graph.nodes.slice(0, 8).map((n) => n.label.slice(0, 40)),
});
