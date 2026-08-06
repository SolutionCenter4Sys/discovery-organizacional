import type { ImportGraph, ImportNode } from "../../../../src/lib/import/types";
import {
  assignTextsToBboxes,
  buildEdgesFromLines,
  filterFlowTexts,
  filterMainFlowComponent,
  inferShape,
  loadPdfPageContext,
} from "../pdf-page-context.ts";

function overlapArea(a: { x: number; y: number; width: number; height: number }, b: typeof a) {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.width, b.x + b.width);
  const y2 = Math.min(a.y + a.height, b.y + b.height);
  if (x2 <= x || y2 <= y) return 0;
  return (x2 - x) * (y2 - y);
}

/** Geometria (bezier+CTM) + texto; descarta shapes vazios sem texto e clusters sem shape. */
export async function extractGeoText(buffer: Buffer): Promise<ImportGraph> {
  const ctx = await loadPdfPageContext(buffer);
  const flowTexts = filterFlowTexts(ctx.texts);

  const filled = ctx.shapes.filter((s) => s.filled && s.closed);
  const labels = assignTextsToBboxes(flowTexts, filled.map((s) => s.bbox));

  const fromShapes: ImportNode[] = filled
    .map((s, i) => ({
      id: `g-${i}`,
      label: labels[i] ?? "",
      shape: inferShape(s.bbox),
      bbox: s.bbox,
    }))
    .filter((n) => n.label.length > 0 || n.bbox.width * n.bbox.height >= 200);

  const usedTextIdx = new Set<number>();
  for (const node of fromShapes) {
    if (!node.bbox) continue;
    flowTexts.forEach((t, idx) => {
      const cx = t.x + t.width / 2;
      const cy = t.y + t.height / 2;
      if (
        cx >= node.bbox!.x &&
        cx <= node.bbox!.x + node.bbox!.width &&
        cy >= node.bbox!.y &&
        cy <= node.bbox!.y + node.bbox!.height
      ) {
        usedTextIdx.add(idx);
      }
    });
  }

  const orphanTexts = flowTexts.filter((_, i) => !usedTextIdx.has(i));
  const extraNodes: ImportNode[] = [];
  for (const t of orphanTexts) {
    if (t.str.length < 4) continue;
    const bbox = {
      x: t.x - 4,
      y: t.y - 2,
      width: Math.max(t.width + 8, 40),
      height: Math.max(t.height + 4, 14),
    };
    if (fromShapes.some((n) => n.bbox && overlapArea(n.bbox, bbox) > bbox.width * bbox.height * 0.5)) {
      continue;
    }
    extraNodes.push({
      id: `x-${extraNodes.length}`,
      label: t.str,
      shape: "rectangle",
      bbox,
    });
  }

  const nodes = [...fromShapes, ...extraNodes];
  const edges = buildEdgesFromLines(ctx.lines, nodes, ctx.viewport);

  return filterMainFlowComponent({
    nodes,
    edges,
    method: "svg-parser",
    warnings: [],
  });
}
