import type { ImportGraph, ImportNode } from "../../../../src/lib/import/types";
import {
  assignTextsToBboxes,
  buildEdgesFromLines,
  filterFlowTexts,
  filterMainFlowComponent,
  inferShape,
  loadPdfPageContext,
} from "../pdf-page-context.ts";

/** Paths fechados preenchidos com CTM — captura cards Miro (bezier arredondados). */
export async function extractBezierCtm(buffer: Buffer): Promise<ImportGraph> {
  const ctx = await loadPdfPageContext(buffer);
  const flowTexts = filterFlowTexts(ctx.texts);

  const filled = ctx.shapes.filter((s) => s.filled && s.closed);
  const labels = assignTextsToBboxes(flowTexts, filled.map((s) => s.bbox));

  const nodes: ImportNode[] = filled.map((s, i) => ({
    id: `n-${i}`,
    label: labels[i] ?? "",
    shape: inferShape(s.bbox),
    bbox: s.bbox,
  }));

  const edges = buildEdgesFromLines(ctx.lines, nodes, ctx.viewport);

  return filterMainFlowComponent({
    nodes,
    edges,
    method: "svg-parser",
    warnings: [],
  });
}
