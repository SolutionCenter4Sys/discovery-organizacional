/**
 * ImportGraph a partir de spans PyMuPDF + linhas vetoriais pdfjs.
 * Agrupa texto por coordenadas (cards Miro) e infere gateways por label/geometria.
 */
import type { ImportBBox, ImportGraph, ImportNode } from "../types";
import {
  buildEdgesFromLines,
  filterMainFlowComponent,
  inferShapeFromBbox,
  isNoiseText,
  type PdfPageContext,
  type TextRun,
} from "./pdf-page-context";
import { dedupePdfNodes } from "./pdf-node-utils";
import type { PdfPyMuPdfSpansResult, PdfTextSpan } from "./pdf-pymupdf-spans";

const MAX_CARD_LABEL = 120;

function isSidebarNoteSpan(span: PdfTextSpan): boolean {
  return span.x < 130 && span.y > 50 && span.text.length > 28;
}

function isLaneHeaderSpan(span: PdfTextSpan): boolean {
  return span.y < 55 && span.y > 30 && span.text.length < 45 && span.x < 120;
}

function filterFlowSpansRaw(spans: PdfTextSpan[]): PdfTextSpan[] {
  return spans.filter(
    (s) =>
      !isNoiseText(s.text) &&
      s.text.length >= 2 &&
      !isSidebarNoteSpan(s) &&
      !isLaneHeaderSpan(s) &&
      !/^\[.+\]_.{20,}/.test(s.text)
  );
}

function scaleSpansToViewport(
  spans: PdfTextSpan[],
  pymupdfPage: { width: number; height: number },
  viewport: { width: number; height: number }
): TextRun[] {
  const sx = viewport.width / pymupdfPage.width;
  const sy = viewport.height / pymupdfPage.height;
  return spans.map((s) => ({
    str: s.text,
    x: s.x * sx,
    y: s.y * sy,
    width: Math.max((s.x1 - s.x) * sx, 1),
    height: Math.max((s.y1 - s.y) * sy, 4),
  }));
}

function horizontalOverlap(a: TextRun, b: TextRun): boolean {
  const a2 = a.x + a.width;
  const b2 = b.x + b.width;
  return !(a2 < b.x - 4 || b2 < a.x - 4);
}

function shouldMergeIntoCard(a: TextRun, b: TextRun): boolean {
  const dy = Math.abs(a.y - b.y);
  const h = Math.max(a.height, b.height, 8);
  if (dy > 28) return false;
  const centerDx = Math.abs(a.x + a.width / 2 - (b.x + b.width / 2));
  if (centerDx > 200) return false;
  if (dy <= h * 1.4 && horizontalOverlap(a, b)) return true;
  if (dy <= h * 1.5 && centerDx < 28) return true;
  return false;
}

export function clusterTextRuns(texts: TextRun[]): TextRun[][] {
  const clusters: TextRun[][] = [];

  for (const t of texts) {
    let merged = false;
    for (const cluster of clusters) {
      if (cluster.some((c) => shouldMergeIntoCard(c, t))) {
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
        if (a.some((x) => b.some((y) => shouldMergeIntoCard(x, y)))) {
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
  const pad = 10;
  const xs = cluster.map((t) => t.x);
  const ys = cluster.map((t) => t.y);
  const x2 = cluster.map((t) => t.x + t.width);
  const y2 = cluster.map((t) => t.y + t.height);
  const rawH = Math.max(...y2) - Math.min(...ys) + pad * 2;
  return {
    x: Math.min(...xs) - pad,
    y: Math.min(...ys) - pad,
    width: Math.max(...x2) - Math.min(...xs) + pad * 2,
    height: Math.max(rawH, 18),
  };
}

function inferShapeForLabel(label: string, bbox: ImportBBox): ImportNode["shape"] {
  const t = label.trim();
  if (/^(no\s*go|sim|não|nao)$/i.test(t)) return "rhombus";
  if (/\?$/.test(t) || /^caso\s/i.test(t) || /^decis[aã]o/i.test(t)) {
    return "rhombus";
  }
  if (/^oportunidade$/i.test(t) || /^in[ií]cio$/i.test(t) || /^fim$/i.test(t)) {
    return "ellipse";
  }
  const geom = inferShapeFromBbox(bbox);
  if (geom !== "rectangle") return geom;
  return "rectangle";
}

export function buildImportGraphFromPdfSpans(
  pymupdf: PdfPyMuPdfSpansResult,
  ctx: PdfPageContext
): ImportGraph {
  if (!pymupdf.page || !pymupdf.spans?.length) {
    return { nodes: [], edges: [], method: "pdf-text", warnings: ["Nenhum span de texto."] };
  }

  const filtered = filterFlowSpansRaw(pymupdf.spans);
  const scaled = scaleSpansToViewport(filtered, pymupdf.page, ctx.viewport);
  const clusters = clusterTextRuns(scaled);

  const nodes: ImportNode[] = clusters
    .map((cluster, i) => {
      cluster.sort((a, b) => a.y - b.y || a.x - b.x);
      const label = cluster
        .map((t) => t.str)
        .join(" ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, MAX_CARD_LABEL);
      const bbox = clusterToBbox(cluster);
      return {
        id: `pt-${i}`,
        label,
        shape: inferShapeForLabel(label, bbox),
        bbox,
      };
    })
    .filter((n) => n.label.length >= 2 && n.bbox.width >= 8);

  const deduped = dedupePdfNodes(nodes);
  const edges = buildEdgesFromLines(ctx.lines, deduped, ctx.viewport);

  const warnings: string[] = [];
  if ((pymupdf.pageCount ?? 1) > 1) {
    warnings.push(
      `PDF com ${pymupdf.pageCount} páginas: apenas a página 1 foi processada.`
    );
  }
  warnings.push(
    `Extração PyMuPDF: ${pymupdf.spanCount ?? pymupdf.spans.length} spans → ${deduped.length} cards.`
  );

  return filterMainFlowComponent({
    nodes: deduped,
    edges,
    method: "pdf-text",
    warnings,
  });
}
