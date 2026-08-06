import type { ImportBBox, ImportGraph, ImportNode } from "../../../../src/lib/import/types";
import {
  buildEdgesFromLines,
  filterFlowTexts,
  filterMainFlowComponent,
  loadPdfPageContext,
  type TextRun,
} from "../pdf-page-context.ts";

function mergeBbox(a: ImportBBox, b: ImportBBox): ImportBBox {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  const x2 = Math.max(a.x + a.width, b.x + b.width);
  const y2 = Math.max(a.y + a.height, b.y + b.height);
  return { x, y, width: x2 - x, height: y2 - y };
}

function textCenter(t: TextRun) {
  return { x: t.x + t.width / 2, y: t.y + t.height / 2 };
}

function shouldMerge(a: TextRun, b: TextRun): boolean {
  const ca = textCenter(a);
  const cb = textCenter(b);
  const dx = Math.abs(ca.x - cb.x);
  const dy = Math.abs(ca.y - cb.y);
  const h = Math.max(a.height, b.height, 6);
  if (dy <= h * 2.5 && dx <= Math.max(a.width, b.width, 40) * 1.5) return true;
  if (dy <= h * 1.2 && dx <= 120) return true;
  return false;
}

function clusterTexts(texts: TextRun[]): TextRun[][] {
  const clusters: TextRun[][] = [];
  for (const t of texts) {
    let merged = false;
    for (const cluster of clusters) {
      if (cluster.some((c) => shouldMerge(c, t))) {
        cluster.push(t);
        merged = true;
        break;
      }
    }
    if (!merged) clusters.push([t]);
  }

  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < clusters.length; i++) {
      for (let j = i + 1; j < clusters.length; j++) {
        const a = clusters[i]!;
        const b = clusters[j]!;
        if (a.some((x) => b.some((y) => shouldMerge(x, y)))) {
          clusters[i] = [...a, ...b];
          clusters.splice(j, 1);
          changed = true;
          break;
        }
      }
      if (changed) break;
    }
  }
  return clusters;
}

function clusterToBbox(cluster: TextRun[]): ImportBBox {
  const pad = 8;
  const xs = cluster.map((t) => t.x);
  const ys = cluster.map((t) => t.y);
  const x2 = cluster.map((t) => t.x + t.width);
  const y2 = cluster.map((t) => t.y + t.height);
  return {
    x: Math.min(...xs) - pad,
    y: Math.min(...ys) - pad,
    width: Math.max(...x2) - Math.min(...xs) + pad * 2,
    height: Math.max(...y2) - Math.min(...ys) + pad * 2,
  };
}

/** Agrupa textos posicionados — padrão Miro: cada card = cluster de linhas de texto. */
export async function extractTextCluster(buffer: Buffer): Promise<ImportGraph> {
  const ctx = await loadPdfPageContext(buffer);
  const flowTexts = filterFlowTexts(ctx.texts);
  const clusters = clusterTexts(flowTexts);

  const nodes: ImportNode[] = clusters
    .filter((c) => c.length > 0)
    .map((cluster, i) => {
      cluster.sort((a, b) => a.y - b.y || a.x - b.x);
      const label = cluster.map((t) => t.str).join(" ").replace(/\s+/g, " ").trim();
      return {
        id: `tc-${i}`,
        label,
        shape: "rectangle" as const,
        bbox: clusterToBbox(cluster),
      };
    })
    .filter((n) => n.bbox.width >= 10 && n.bbox.height >= 6);

  const edges = buildEdgesFromLines(ctx.lines, nodes, ctx.viewport);

  return filterMainFlowComponent({
    nodes,
    edges,
    method: "svg-parser",
    warnings: [],
  });
}
