/**
 * Segregação pura (sem IO): separa esqueleto de fluxo de textos contextuais
 * usando spans PyMuPDF e heurísticas determinísticas (LAY-01).
 */
import type { ImportAnnotation, ImportBBox, ImportGraph } from "../types";
import { buildTitleCandidates, fold, isContextualFlowLabel } from "./pdf-fusion-merge";
import type { PdfTextSpan } from "./pdf-pymupdf-spans";

export interface SegregationResult {
  graph: ImportGraph;
  warnings: string[];
}

/** Ruído recorrente — espelha pdf-fusion-merge (não exportado lá). */
function isNoiseText(t: string): boolean {
  return (
    /^documento interno$/i.test(t) ||
    /^\d+\.\d+\s*\|\s*v[\d.]+/i.test(t) ||
    /^["“]/.test(t) ||
    /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(t) ||
    t.length <= 1
  );
}

function spanCenter(s: PdfTextSpan): { cx: number; cy: number } {
  return {
    cx: (s.x + s.x1) / 2,
    cy: (s.y + s.y1) / 2,
  };
}

function spanInsideBbox(s: PdfTextSpan, bbox: ImportBBox): boolean {
  const { cx, cy } = spanCenter(s);
  return (
    cx >= bbox.x - 2 &&
    cx <= bbox.x + bbox.width + 2 &&
    cy >= bbox.y - 2 &&
    cy <= bbox.y + bbox.height + 2
  );
}

function spanToImportBBox(s: PdfTextSpan): ImportBBox {
  return {
    x: s.x,
    y: s.y,
    width: Math.max(s.x1 - s.x, 1),
    height: Math.max(s.y1 - s.y, 1),
  };
}

function nodeDegree(graph: ImportGraph, nodeId: string): number {
  let deg = 0;
  for (const e of graph.edges) {
    if (e.source === nodeId) deg++;
    if (e.target === nodeId) deg++;
  }
  return deg;
}

/** Texto contextual (citação, bullet, SLA) — não é título de card. */
export function isAnnotationText(text: string): boolean {
  const t = (text || "").trim();
  if (!t) return false;
  if (/^["“]/.test(t)) return true;
  if (/^[•\-–—]\s/.test(t)) return true;
  if (t.length > 55) return true;
  if (/SLA|métrica|treinamento|responsável:/i.test(t)) return true;
  return false;
}

export function inferAnnotationKind(
  _text: string
): ImportAnnotation["kind"] {
  return "contextual";
}

/**
 * Separa spans contextuais em annotations[] e remove nós que são só contexto.
 * attachToNodeId omitido — resolvido na Phase 18 por proximidade espacial.
 */
export function segregateContextualTexts(
  graph: ImportGraph,
  spans: PdfTextSpan[]
): SegregationResult {
  const warnings: string[] = [];
  const titleCandidates = new Set(
    buildTitleCandidates(spans).map((t) => fold(t))
  );
  const annotations: ImportAnnotation[] = [...(graph.annotations ?? [])];
  const annotatedTexts = new Set<string>();

  for (const node of graph.nodes) {
    if (!node.bbox) continue;
    const inside = spans.filter((s) => spanInsideBbox(s, node.bbox!));
    if (!inside.length) continue;

    const minY = Math.min(...inside.map((s) => s.y));

    for (const s of inside) {
      const text = s.text.trim();
      if (!text) continue;

      const inTitleBand = s.y - minY <= 5 && titleCandidates.has(fold(text));
      if (inTitleBand) continue;

      if (isAnnotationText(text)) {
        if (annotatedTexts.has(text)) continue;
        annotatedTexts.add(text);
        annotations.push({
          text,
          kind: inferAnnotationKind(text),
          bbox: spanToImportBBox(s),
        });
        continue;
      }

      if (isNoiseText(text)) continue;
    }
  }

  const removeIds = new Set<string>();
  for (const node of graph.nodes) {
    const label = (node.label || "").trim();
    if (!isAnnotationText(label) && !isContextualFlowLabel(label)) continue;
    const deg = nodeDegree(graph, node.id);
    if (deg === 0 || label.length > 45 || isContextualFlowLabel(label)) {
      removeIds.add(node.id);
    }
  }

  const nodes = graph.nodes.filter((n) => !removeIds.has(n.id));
  const keep = new Set(nodes.map((n) => n.id));
  const edges = graph.edges.filter(
    (e) => keep.has(e.source) && keep.has(e.target)
  );

  if (annotations.length > (graph.annotations?.length ?? 0)) {
    const added = annotations.length - (graph.annotations?.length ?? 0);
    warnings.push(
      `Segregação contextual: ${added} anotação(ões) extraída(s).`
    );
  }

  return {
    graph: { ...graph, nodes, edges, annotations },
    warnings,
  };
}
