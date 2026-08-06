/**
 * Utilitários compartilhados — parse de operadores PDF Skia com CTM.
 */
import type { ImportBBox, ImportEdge, ImportGraph, ImportNode } from "../../../src/lib/import/types";

export interface Point {
  x: number;
  y: number;
}

export interface TextRun {
  str: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ParsedLine {
  from: Point;
  to: Point;
}

export interface ParsedShape {
  points: Point[];
  closed: boolean;
  filled: boolean;
  stroked: boolean;
  bbox: ImportBBox;
}

export interface PdfPageContext {
  viewport: { width: number; height: number };
  texts: TextRun[];
  shapes: ParsedShape[];
  lines: ParsedLine[];
}

type Matrix = [number, number, number, number, number, number];

const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

const PATH_MOVE = 13;
const PATH_LINE = 14;
const PATH_CURVE = 15;
const PATH_CURVE2 = 16;
const PATH_CURVE3 = 17;
const PATH_CLOSE = 18;
const PATH_RECT = 19;

function multiply(a: Matrix, b: Matrix): Matrix {
  return [
    a[0] * b[0] + a[2] * b[1],
    a[1] * b[0] + a[3] * b[1],
    a[0] * b[2] + a[2] * b[3],
    a[1] * b[2] + a[3] * b[3],
    a[0] * b[4] + a[2] * b[5] + a[4],
    a[1] * b[4] + a[3] * b[5] + a[5],
  ];
}

function apply(m: Matrix, p: Point): Point {
  return {
    x: m[0] * p.x + m[2] * p.y + m[4],
    y: m[1] * p.x + m[3] * p.y + m[5],
  };
}

function flattenCoords(args: unknown[]): number[] {
  const nums: number[] = [];
  for (let i = 1; i < args.length; i++) {
    const chunk = args[i];
    if (Array.isArray(chunk)) {
      for (const n of chunk) {
        if (typeof n === "number") nums.push(n);
      }
    }
  }
  return nums;
}

function parsePathPoints(opCodes: number[], coords: number[]): { points: Point[]; closed: boolean } {
  const points: Point[] = [];
  let ci = 0;
  let closed = false;

  for (const op of opCodes) {
    if (op === PATH_RECT && ci + 4 <= coords.length) {
      const x = coords[ci]!;
      const y = coords[ci + 1]!;
      const w = coords[ci + 2]!;
      const h = coords[ci + 3]!;
      ci += 4;
      const y0 = h < 0 ? y + h : y;
      const ah = Math.abs(h);
      points.push({ x, y: y0 }, { x: x + w, y: y0 }, { x: x + w, y: y0 + ah }, { x, y: y0 + ah });
      closed = true;
    } else if (op === PATH_MOVE && ci + 2 <= coords.length) {
      points.push({ x: coords[ci]!, y: coords[ci + 1]! });
      ci += 2;
    } else if (op === PATH_LINE && ci + 2 <= coords.length) {
      points.push({ x: coords[ci]!, y: coords[ci + 1]! });
      ci += 2;
    } else if (op === PATH_CURVE && ci + 6 <= coords.length) {
      points.push({ x: coords[ci + 4]!, y: coords[ci + 5]! });
      ci += 6;
    } else if (op === PATH_CURVE2 && ci + 4 <= coords.length) {
      points.push({ x: coords[ci + 2]!, y: coords[ci + 3]! });
      ci += 4;
    } else if (op === PATH_CURVE3 && ci + 4 <= coords.length) {
      points.push({ x: coords[ci + 2]!, y: coords[ci + 3]! });
      ci += 4;
    } else if (op === PATH_CLOSE) {
      closed = true;
    }
  }
  return { points, closed };
}

function bboxFromPoints(points: Point[], vh: number): ImportBBox {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  return {
    x: minX,
    y: vh - maxY,
    width: maxX - minX,
    height: maxY - minY,
  };
}

function pdfToTopDown(points: Point[], vh: number): Point[] {
  return points.map((p) => ({ x: p.x, y: vh - p.y }));
}

export async function loadPdfPageContext(buffer: Buffer, pageIndex = 1): Promise<PdfPageContext> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const { OPS } = pdfjs;
  const doc = await pdfjs.getDocument({
    data: new Uint8Array(buffer),
    disableFontFace: true,
  }).promise;
  const page = await doc.getPage(pageIndex);
  const viewport = page.getViewport({ scale: 1 });
  const vh = viewport.height;
  const ops = await page.getOperatorList();
  const textContent = await page.getTextContent();

  const texts: TextRun[] = textContent.items
    .filter((it): it is { str: string; transform: number[]; width: number; height: number } =>
      "str" in it && Boolean(it.str?.trim())
    )
    .map((it) => ({
      str: it.str.trim(),
      x: it.transform[4]!,
      y: vh - it.transform[5]!,
      width: it.width ?? 0,
      height: Math.max(it.height ?? 0, 4),
    }));

  const stack: Matrix[] = [IDENTITY];
  let ctm: Matrix = IDENTITY;
  const shapes: ParsedShape[] = [];
  const lines: ParsedLine[] = [];

  let pendingLocal: Point[] = [];
  let pendingClosed = false;

  const flushPath = (mode: "fill" | "stroke" | "both") => {
    if (pendingLocal.length < 2) {
      pendingLocal = [];
      pendingClosed = false;
      return;
    }
    const transformed = pendingLocal.map((p) => apply(ctm, p));
    const bbox = bboxFromPoints(transformed, vh);
    const area = bbox.width * bbox.height;
    const pageArea = viewport.width * viewport.height;

    if (area > pageArea * 0.25 || bbox.width > viewport.width * 0.95) {
      pendingLocal = [];
      pendingClosed = false;
      return;
    }

    if (pendingClosed && bbox.width >= 6 && bbox.height >= 4 && area >= 30) {
      shapes.push({
        points: pdfToTopDown(transformed, vh),
        closed: true,
        filled: mode === "fill" || mode === "both",
        stroked: mode === "stroke" || mode === "both",
        bbox,
      });
    } else if (!pendingClosed && transformed.length >= 2 && mode !== "fill") {
      const a = pdfToTopDown([transformed[0]!], vh)[0]!;
      const b = pdfToTopDown([transformed[transformed.length - 1]!], vh)[0]!;
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      if (len > 8) lines.push({ from: a, to: b });
    }

    pendingLocal = [];
    pendingClosed = false;
  };

  for (let i = 0; i < ops.fnArray.length; i++) {
    const fn = ops.fnArray[i]!;
    const args = ops.argsArray[i]! as unknown[];

    if (fn === OPS.save) {
      stack.push(ctm);
    } else if (fn === OPS.restore) {
      ctm = stack.pop() ?? IDENTITY;
    } else if (fn === OPS.transform) {
      const [a, b, c, d, e, f] = args as number[];
      ctm = multiply(ctm, [a, b, c, d, e, f]);
    } else if (fn === OPS.constructPath) {
      const opCodes = args[0] as number[];
      const coords = flattenCoords(args);
      const parsed = parsePathPoints(opCodes, coords);
      pendingLocal = parsed.points;
      pendingClosed = parsed.closed;
    } else if (fn === OPS.fill || fn === OPS.eoFill) {
      flushPath("fill");
    } else if (fn === OPS.stroke) {
      flushPath("stroke");
    } else if (fn === OPS.fillStroke || fn === OPS.eoFillStroke) {
      flushPath("both");
    } else if (fn === OPS.closeFillStroke || fn === OPS.closeEOFillStroke) {
      pendingClosed = true;
      flushPath("both");
    }
  }

  return {
    viewport: { width: viewport.width, height: vh },
    texts,
    shapes,
    lines,
  };
}

export function isNoiseText(str: string): boolean {
  const s = str.trim();
  if (!s) return true;
  if (/^documento interno$/i.test(s)) return true;
  if (/^\d+\.\d+\s*\|\s*v[\d.]+/i.test(s)) return true;
  if (/^fluxo de$/i.test(s)) return true;
  if (/^uxo de$/i.test(s)) return true;
  if (/^[\p{Emoji}\p{Symbol}]+$/u.test(s) && s.length <= 2) return true;
  if (s.length <= 2 && !/\d/.test(s)) return true;
  return false;
}

export function filterFlowTexts(texts: TextRun[]): TextRun[] {
  return texts.filter((t) => !isNoiseText(t.str));
}

export function snapEndpoint(point: Point, nodes: ImportNode[], tolerance: number): string | null {
  let best: { id: string; dist: number } | null = null;
  for (const node of nodes) {
    if (!node.bbox) continue;
    const cx = Math.min(Math.max(point.x, node.bbox.x), node.bbox.x + node.bbox.width);
    const cy = Math.min(Math.max(point.y, node.bbox.y), node.bbox.y + node.bbox.height);
    const d = Math.hypot(point.x - cx, point.y - cy);
    if (d > tolerance) continue;
    if (!best || d < best.dist) best = { id: node.id, dist: d };
  }
  return best?.id ?? null;
}

export function buildEdgesFromLines(
  lines: ParsedLine[],
  nodes: ImportNode[],
  viewport: { width: number; height: number }
): ImportEdge[] {
  const tolerance = Math.hypot(viewport.width, viewport.height) * 0.035;
  const edges: ImportEdge[] = [];
  const seen = new Set<string>();

  for (const line of lines) {
    const src = snapEndpoint(line.from, nodes, tolerance);
    const tgt = snapEndpoint(line.to, nodes, tolerance);
    if (!src || !tgt || src === tgt) continue;
    const key = `${src}→${tgt}`;
    if (seen.has(key)) continue;
    seen.add(key);
    edges.push({ id: `e-${edges.length}`, source: src, target: tgt });
  }
  return edges;
}

export function assignTextsToBboxes(
  texts: TextRun[],
  bboxes: ImportBBox[]
): string[] {
  return bboxes.map((bbox) => {
    const inside = texts.filter((t) => {
      const cx = t.x + t.width / 2;
      const cy = t.y + t.height / 2;
      return (
        cx >= bbox.x - 2 &&
        cx <= bbox.x + bbox.width + 2 &&
        cy >= bbox.y - 2 &&
        cy <= bbox.y + bbox.height + 2
      );
    });
    inside.sort((a, b) => a.y - b.y || a.x - b.x);
    return inside.map((t) => t.str).join(" ").replace(/\s+/g, " ").trim();
  });
}

export function filterMainFlowComponent(graph: ImportGraph): ImportGraph {
  const adj = new Map<string, Set<string>>();
  for (const n of graph.nodes) adj.set(n.id, new Set());
  for (const e of graph.edges) {
    adj.get(e.source)?.add(e.target);
    adj.get(e.target)?.add(e.source);
  }

  const visited = new Set<string>();
  let best = new Set<string>();

  for (const start of graph.nodes.map((n) => n.id)) {
    if (visited.has(start)) continue;
    const comp = new Set<string>();
    const stack = [start];
    while (stack.length) {
      const id = stack.pop()!;
      if (visited.has(id)) continue;
      visited.add(id);
      comp.add(id);
      for (const nb of adj.get(id) ?? []) {
        if (!visited.has(nb)) stack.push(nb);
      }
    }
    if (comp.size > best.size) best = comp;
  }

  const nodeIds = best;
  const nodes = graph.nodes.filter((n) => nodeIds.has(n.id));
  const ids = new Set(nodes.map((n) => n.id));
  const edges = graph.edges.filter((e) => ids.has(e.source) && ids.has(e.target));

  return {
    ...graph,
    nodes,
    edges,
    warnings: [
      ...(graph.warnings ?? []),
      ...(graph.nodes.length > nodes.length
        ? [`Filtrados ${graph.nodes.length - nodes.length} nó(s) órfão(s)`]
        : []),
    ],
  };
}

export function inferShape(bbox: ImportBBox, aspectHint?: number): ImportNode["shape"] {
  const ratio = bbox.width / Math.max(bbox.height, 1);
  if (ratio > 0.75 && ratio < 1.35 && bbox.width < 80 && bbox.height < 80) return "ellipse";
  if (ratio > 0.65 && ratio < 1.55 && bbox.width < bbox.height * 1.2) return "rhombus";
  return "rectangle";
}

export function scoreGraph(
  graph: ImportGraph,
  ctx: PdfPageContext,
  strategy: string
): Record<string, number | string | boolean> {
  const flowTexts = filterFlowTexts(ctx.texts);
  const labeled = graph.nodes.filter((n) => n.label.trim()).length;
  const charsInNodes = graph.nodes.reduce((acc, n) => acc + n.label.length, 0);
  const totalChars = flowTexts.reduce((acc, t) => acc + t.str.length, 0);

  return {
    strategy,
    nodes: graph.nodes.length,
    edges: graph.edges.length,
    labeledNodes: labeled,
    labelCoverage: totalChars > 0 ? Math.round((charsInNodes / totalChars) * 100) / 100 : 0,
    rawShapes: ctx.shapes.length,
    rawLines: ctx.lines.length,
    flowTextRuns: flowTexts.length,
    edgeLineRatio:
      ctx.lines.length > 0 ? Math.round((graph.edges.length / ctx.lines.length) * 100) / 100 : 0,
  };
}
