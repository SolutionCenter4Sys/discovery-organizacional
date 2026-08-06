import { readFileSync } from "node:fs";
import { extractPdfVectorGraph } from "../../../src/lib/import/extractors/pdf-vector.ts";
import { assignTextsToBboxes, filterFlowTexts } from "../../../src/lib/import/extractors/pdf-page-context.ts";

const buf = readFileSync(process.argv[2]);
const r = await extractPdfVectorGraph(buf);
if (!r.context || !r.graph) throw new Error(r.error);
const filled = r.context.shapes.filter((s) => s.filled);
const labels = assignTextsToBboxes(
  filterFlowTexts(r.context.texts),
  filled.map((s) => s.bbox)
);
console.log({
  filledShapes: filled.length,
  labeled: labels.filter(Boolean).length,
  nodesAfterFilter: r.graph.nodes.length,
  sample: r.graph.nodes.slice(0, 12).map((n) => ({
    label: (n.label || "").slice(0, 50),
    w: n.bbox?.width,
    h: n.bbox?.height,
  })),
});
