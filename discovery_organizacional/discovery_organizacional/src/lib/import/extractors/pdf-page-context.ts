/**
 * Parse de operadores PDF Skia/Miro via pdfjs — geometria + texto posicionado.
 */
import type { ImportBBox, ImportEdge, ImportGraph, ImportNode } from "../types";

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
  closed: boolean;
  filled: boolean;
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

/** Descarta citações e blocos de texto decorativo Miro. */
export const MAX_FLOW_NODE_LABEL_LENGTH = 120;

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

function parsePathPoints(
  opCodes: number[],
  coords: number[]
): { points: Point[]; closed: boolean } {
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
      points.push(
        { x, y: y0 },
        { x: x + w, y: y0 },
        { x: x + w, y: y0 + ah },
        { x, y: y0 + ah }
      );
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

function readMinMax(minMaxRaw: unknown): { x0: number; y0: number; x1: number; y1: number } | null {
  if (!minMaxRaw || typeof minMaxRaw !== "object") return null;
  const r = minMaxRaw as Record<number, number>;
  const x0 = r[0];
  const y0 = r[1];
  const x1 = r[2];
  const y1 = r[3];
  if ([x0, y0, x1, y1].some((v) => typeof v !== "number")) return null;
  return { x0, y0, x1, y1 };
}

function isFillPaintOp(paintOp: number, OPS: Record<string, number>): boolean {
  return (
    paintOp === OPS.fill ||
    paintOp === OPS.eoFill ||
    paintOp === OPS.fillStroke ||
    paintOp === OPS.eoFillStroke ||
    paintOp === OPS.closeFillStroke ||
    paintOp === OPS.closeEOFillStroke ||
    paintOp === OPS.endPath
  );
}

function pdfToTopDown(points: Point[], vh: number): Point[] {
  return points.map((p) => ({ x: p.x, y: vh - p.y }));
}

function flushPendingPath(
  mode: "fill" | "stroke" | "both",
  pendingLocal: Point[],
  pendingClosed: boolean,
  ctm: Matrix,
  vh: number,
  viewport: { width: number; height: number },
  shapes: ParsedShape[],
  lines: ParsedLine[]
): void {
  if (pendingLocal.length < 2) return;

  const transformed = pendingLocal.map((p) => apply(ctm, p));
  const bbox = bboxFromPoints(transformed, vh);
  const area = bbox.width * bbox.height;
  const pageArea = viewport.width * viewport.height;

  if (area > pageArea * 0.25 || bbox.width > viewport.width * 0.95) return;

  if (pendingClosed && bbox.width >= 6 && bbox.height >= 4 && area >= 30) {
    shapes.push({
      closed: true,
      filled: mode === "fill" || mode === "both",
      bbox,
    });
  } else if (!pendingClosed && transformed.length >= 2 && mode !== "fill") {
    const a = pdfToTopDown([transformed[0]!], vh)[0]!;
    const b = pdfToTopDown([transformed[transformed.length - 1]!], vh)[0]!;
    if (Math.hypot(b.x - a.x, b.y - a.y) > 8) {
      lines.push({ from: a, to: b });
    }
  }
}

export async function loadPdfPageContext(
  buffer: Buffer,
  pageIndex = 1
): Promise<PdfPageContext> {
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
    .filter((it) => "str" in it && Boolean(it.str?.trim()))
    .map((it) => {
      const item = it as {
        str: string;
        transform: number[];
        width?: number;
        height?: number;
      };
      return {
        str: item.str.trim(),
        x: item.transform[4]!,
        y: vh - item.transform[5]!,
        width: item.width ?? 0,
        height: Math.max(item.height ?? 0, 4),
      };
    });

  const stack: Matrix[] = [IDENTITY];
  let ctm: Matrix = IDENTITY;
  const shapes: ParsedShape[] = [];
  const lines: ParsedLine[] = [];

  let pendingLocal: Point[] = [];
  let pendingClosed = false;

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
      const paintOp = args[0] as number;
      const minMax = readMinMax(args[2]);

      if (typeof paintOp === "number" && minMax) {
        const { x0, y0, x1, y1 } = minMax;
        pendingLocal = [
          { x: x0, y: y0 },
          { x: x1, y: y0 },
          { x: x1, y: y1 },
          { x: x0, y: y1 },
        ];
        pendingClosed = true;
        if (isFillPaintOp(paintOp, OPS)) {
          flushPendingPath("fill", pendingLocal, pendingClosed, ctm, vh, viewport, shapes, lines);
        } else if (paintOp === OPS.stroke || paintOp === OPS.closeStroke) {
          const p0 = apply(ctm, { x: x0, y: y0 });
          const p1 = apply(ctm, { x: x1, y: y1 });
          const len = Math.hypot(p1.x - p0.x, p1.y - p0.y);
          if (len > 8) {
            const from = pdfToTopDown([p0], vh)[0]!;
            const to = pdfToTopDown([p1], vh)[0]!;
            lines.push({ from, to });
          }
        }
        pendingLocal = [];
        pendingClosed = false;
      } else if (Array.isArray(args[0])) {
        const opCodes = args[0] as number[];
        const coords = flattenCoords(args);
        const parsed = parsePathPoints(opCodes, coords);
        pendingLocal = parsed.points;
        pendingClosed = parsed.closed;
      }
    } else if (fn === OPS.fill || fn === OPS.eoFill) {
      flushPendingPath("fill", pendingLocal, pendingClosed, ctm, vh, viewport, shapes, lines);
      pendingLocal = [];
      pendingClosed = false;
    } else if (fn === OPS.stroke) {
      flushPendingPath("stroke", pendingLocal, pendingClosed, ctm, vh, viewport, shapes, lines);
      pendingLocal = [];
      pendingClosed = false;
    } else if (fn === OPS.fillStroke || fn === OPS.eoFillStroke) {
      flushPendingPath("both", pendingLocal, pendingClosed, ctm, vh, viewport, shapes, lines);
      pendingLocal = [];
      pendingClosed = false;
    } else if (fn === OPS.closeFillStroke || fn === OPS.closeEOFillStroke) {
      pendingClosed = true;
      flushPendingPath("both", pendingLocal, pendingClosed, ctm, vh, viewport, shapes, lines);
      pendingLocal = [];
      pendingClosed = false;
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

export function assignTextsToBboxes(texts: TextRun[], bboxes: ImportBBox[]): string[] {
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
    return inside
      .map((t) => t.str)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
  });
}

function snapEndpoint(
  point: Point,
  nodes: ImportNode[],
  tolerance: number
): string | null {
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

/** Linhas com pelo menos um endpoint próximo a algum nó — métrica de confiança mais justa. */
export function countLinesNearNodes(
  lines: ParsedLine[],
  nodes: ImportNode[],
  viewport: { width: number; height: number }
): number {
  const tolerance = Math.hypot(viewport.width, viewport.height) * 0.035;
  let count = 0;
  for (const line of lines) {
    const nearFrom = snapEndpoint(line.from, nodes, tolerance);
    const nearTo = snapEndpoint(line.to, nodes, tolerance);
    if (nearFrom || nearTo) count++;
  }
  return count;
}

export function inferShapeFromBbox(bbox: ImportBBox): ImportNode["shape"] {
  const ratio = bbox.width / Math.max(bbox.height, 1);
  if (ratio > 0.75 && ratio < 1.35 && bbox.width < 80 && bbox.height < 80) {
    return "ellipse";
  }
  if (ratio > 0.65 && ratio < 1.55 && bbox.width < bbox.height * 1.2) {
    return "rhombus";
  }
  return "rectangle";
}

export function filterMainFlowComponent(graph: ImportGraph): ImportGraph {
  if (graph.edges.length === 0) {
    return graph;
  }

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

  const nodes = graph.nodes.filter((n) => best.has(n.id));
  const ids = new Set(nodes.map((n) => n.id));
  const edges = graph.edges.filter((e) => ids.has(e.source) && ids.has(e.target));

  return {
    ...graph,
    nodes,
    edges,
    warnings: [
      ...(graph.warnings ?? []),
      ...(graph.nodes.length > nodes.length
        ? [`Ruído filtrado: ${graph.nodes.length - nodes.length} nó(s) órfão(s) removido(s).`]
        : []),
    ],
  };
}
