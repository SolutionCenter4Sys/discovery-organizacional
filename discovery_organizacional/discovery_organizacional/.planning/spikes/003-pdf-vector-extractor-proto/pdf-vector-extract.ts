/**
 * Spike 003 — extractor vetorial de PDF → ImportGraph (protótipo).
 * Filtra ruído (comentários/caixas soltas) mantendo apenas o componente conexo principal do fluxo.
 */
import type { ImportBBox, ImportEdge, ImportGraph, ImportNode } from "../../../src/lib/import/types";
import {
  classifyPathGeometry,
  classifyPdfRect,
  type Point,
} from "../002-path-geometry-classifier/classify-path-geometry.ts";

export interface PdfVectorExtractOptions {
  pageIndex?: number;
  minNodeArea?: number;
}

interface RawShape {
  id: string;
  geometry: string;
  bbox: ImportBBox;
  label: string;
  filled: boolean;
  stroked: boolean;
}

interface RawLine {
  id: string;
  from: Point;
  to: Point;
}

interface TextRun {
  str: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

const FLOW_SHAPES = new Set(["rectangle", "rhombus", "ellipse"]);

/**
 * pdfjs 4.x `constructPath` args: array de chunks `[opCodes[], coords[], bbox?]`.
 * Retângulos Skia/jsPDF: `[[19], [x,y,w,h], [x1,y1,x2,y2]]` com h frequentemente negativo.
 */
function parseConstructPath(args: unknown[]): { points: Point[]; closed: boolean } {
  const points: Point[] = [];
  if (!Array.isArray(args) || args.length < 2) return { points, closed: false };

  const opChunk = args[0] as number[];
  const coordChunk = args[1] as number[];

  if (opChunk?.length === 1 && opChunk[0] === 19 && coordChunk?.length === 4) {
    const [x, y, w, h] = coordChunk;
    const absH = Math.abs(h);
    const yMin = h < 0 ? y + h : y;
    points.push(
      { x, y: yMin },
      { x: x + w, y: yMin },
      { x: x + w, y: yMin + absH },
      { x, y: yMin + absH }
    );
    return { points, closed: true };
  }

  if (opChunk?.includes(13) && opChunk?.includes(14) && coordChunk?.length >= 4) {
    points.push({ x: coordChunk[0]!, y: coordChunk[1]! });
    points.push({ x: coordChunk[2]!, y: coordChunk[3]! });
    return { points, closed: false };
  }

  let ci = 0;
  let closed = false;
  for (const op of opChunk ?? []) {
    if (op === 13) {
      points.push({ x: coordChunk[ci]!, y: coordChunk[ci + 1]! });
      ci += 2;
    } else if (op === 14) {
      points.push({ x: coordChunk[ci]!, y: coordChunk[ci + 1]! });
      ci += 2;
    } else if (op === 19) {
      closed = true;
    }
  }
  return { points, closed };
}

function bboxArea(b: ImportBBox) {
  return b.width * b.height;
}

function pointInBbox(p: Point, b: ImportBBox, pad = 4): boolean {
  return (
    p.x >= b.x - pad &&
    p.x <= b.x + b.width + pad &&
    p.y >= b.y - pad &&
    p.y <= b.y + b.height + pad
  );
}

function assignLabelToShape(shape: RawShape, texts: TextRun[]): string {
  const cx = shape.bbox.x + shape.bbox.width / 2;
  const cy = shape.bbox.y + shape.bbox.height / 2;

  let best: TextRun | null = null;
  let bestDist = Infinity;

  for (const t of texts) {
    const tcx = t.x + t.width / 2;
    const tcy = t.y + t.height / 2;
    if (!pointInBbox({ x: tcx, y: tcy }, shape.bbox, 8)) continue;
    const d = Math.hypot(cx - tcx, cy - tcy);
    if (d < bestDist) {
      bestDist = d;
      best = t;
    }
  }

  return best?.str.trim() ?? "";
}

function snapEndpoint(point: Point, nodes: ImportNode[], tolerance: number): string | null {
  let best: { id: string; dist: number } | null = null;
  for (const node of nodes) {
    if (!node.bbox) continue;
    const cx = Math.min(
      Math.max(point.x, node.bbox.x),
      node.bbox.x + node.bbox.width
    );
    const cy = Math.min(
      Math.max(point.y, node.bbox.y),
      node.bbox.y + node.bbox.height
    );
    const d = Math.hypot(point.x - cx, point.y - cy);
    if (d > tolerance) continue;
    if (!best || d < best.dist) best = { id: node.id, dist: d };
  }
  return best?.id ?? null;
}

/** Mantém o maior componente conexo do grafo (ignora comentários órfãos). */
export function filterMainFlowComponent(graph: ImportGraph): ImportGraph {
  const adj = new Map<string, Set<string>>();
  for (const n of graph.nodes) adj.set(n.id, new Set());
  for (const e of graph.edges) {
    adj.get(e.source)?.add(e.target);
    adj.get(e.target)?.add(e.source);
  }

  const visited = new Set<string>();
  let bestComponent: Set<string> = new Set();

  for (const start of graph.nodes.map((n) => n.id)) {
    if (visited.has(start)) continue;
    const stack = [start];
    const component = new Set<string>();
    while (stack.length) {
      const id = stack.pop()!;
      if (visited.has(id)) continue;
      visited.add(id);
      component.add(id);
      for (const nb of adj.get(id) ?? []) {
        if (!visited.has(nb)) stack.push(nb);
      }
    }
    if (component.size > bestComponent.size) bestComponent = component;
  }

  const nodes = graph.nodes.filter((n) => bestComponent.has(n.id));
  const nodeIds = new Set(nodes.map((n) => n.id));
  const edges = graph.edges.filter(
    (e) => nodeIds.has(e.source) && nodeIds.has(e.target)
  );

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

export async function extractPdfVectorGraph(
  buffer: Buffer,
  options?: PdfVectorExtractOptions
): Promise<{ ok: boolean; graph?: ImportGraph; error?: string; debug?: Record<string, unknown> }> {
  try {
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const { OPS } = pdfjs;

    const data = new Uint8Array(buffer);
    const doc = await pdfjs.getDocument({
      data,
      useSystemFonts: true,
      disableFontFace: true,
    }).promise;
    const pageNum = options?.pageIndex ?? 1;
    const page = await doc.getPage(pageNum);
    const viewport = page.getViewport({ scale: 1 });
    const ops = await page.getOperatorList();
    const textContent = await page.getTextContent();

    const texts: TextRun[] = textContent.items
      .filter((it): it is { str: string; transform: number[]; width: number; height: number } =>
        "str" in it && Boolean(it.str?.trim())
      )
      .map((it) => ({
        str: it.str.trim(),
        x: it.transform[4]!,
        y: viewport.height - it.transform[5]!,
        width: it.width ?? 0,
        height: it.height ?? 0,
      }));

    const rawShapes: RawShape[] = [];
    const rawLines: RawLine[] = [];
    let shapeIdx = 0;
    let lineIdx = 0;
    let pendingPath: Point[] = [];
    let pendingClosed = false;

    const flushPath = (mode: "fill" | "stroke" | "both") => {
      if (pendingPath.length < 2) {
        pendingPath = [];
        pendingClosed = false;
        return;
      }

      const classified = classifyPathGeometry(pendingPath);
      const bbox = classified.bbox;

      if (classified.geometry === "line" && mode !== "fill") {
        rawLines.push({
          id: `line-${lineIdx++}`,
          from: pendingPath[0]!,
          to: pendingPath[pendingPath.length - 1]!,
        });
      } else if (
        pendingClosed &&
        FLOW_SHAPES.has(classified.geometry) &&
        bbox.width > 8 &&
        bbox.height > 8
      ) {
        rawShapes.push({
          id: `shape-${shapeIdx++}`,
          geometry: classified.geometry,
          bbox: {
            x: bbox.x,
            y: viewport.height - bbox.y - bbox.height,
            width: bbox.width,
            height: bbox.height,
          },
          label: "",
          filled: mode === "fill" || mode === "both",
          stroked: mode === "stroke" || mode === "both",
        });
      }

      pendingPath = [];
      pendingClosed = false;
    };

    for (let i = 0; i < ops.fnArray.length; i++) {
      const fn = ops.fnArray[i]!;
      const args = ops.argsArray[i]!;

      if (fn === OPS.constructPath) {
        const parsed = parseConstructPath(args as unknown[]);
        pendingPath = parsed.points;
        pendingClosed = parsed.closed;
      } else if (fn === OPS.rectangle) {
        const [x, y, w, h] = args as number[];
        const classified = classifyPdfRect(x, y, w, h);
        rawShapes.push({
          id: `shape-${shapeIdx++}`,
          geometry: classified.geometry,
          bbox: {
            x,
            y: viewport.height - y - h,
            width: w,
            height: h,
          },
          label: "",
          filled: false,
          stroked: true,
        });
        pendingPath = [];
      } else if (fn === OPS.fill || fn === OPS.eoFill) {
        flushPath("fill");
      } else if (fn === OPS.stroke) {
        flushPath("stroke");
      } else if (fn === OPS.fillStroke || fn === OPS.eoFillStroke) {
        flushPath("both");
      }
    }

    const minArea = options?.minNodeArea ?? 400;
    const candidates = rawShapes.filter((s) => {
      const area = bboxArea(s.bbox);
      if (area < minArea) return false;
      if (!FLOW_SHAPES.has(s.geometry)) return false;
      return true;
    });

    for (const shape of candidates) {
      shape.label = assignLabelToShape(shape, texts);
    }

    const nodes: ImportNode[] = candidates.map((s) => ({
      id: s.id,
      label: s.label,
      shape:
        s.geometry === "rectangle"
          ? "rectangle"
          : s.geometry === "rhombus"
            ? "rhombus"
            : s.geometry === "ellipse"
              ? "ellipse"
              : "unknown",
      bbox: s.bbox,
    }));

    const tolerance = Math.hypot(viewport.width, viewport.height) * 0.04;
    const edges: ImportEdge[] = [];

    for (const line of rawLines) {
      const src = snapEndpoint(
        { x: line.from.x, y: viewport.height - line.from.y },
        nodes,
        tolerance
      );
      const tgt = snapEndpoint(
        { x: line.to.x, y: viewport.height - line.to.y },
        nodes,
        tolerance
      );
      if (src && tgt && src !== tgt) {
        edges.push({
          id: `edge-${edges.length}`,
          source: src,
          target: tgt,
        });
      }
    }

    let graph: ImportGraph = {
      nodes,
      edges,
      method: "svg-parser",
      warnings: [],
    };

    graph = filterMainFlowComponent(graph);

    return {
      ok: true,
      graph,
      debug: {
        textCount: texts.length,
        rawShapeCount: rawShapes.length,
        rawLineCount: rawLines.length,
        candidateCount: candidates.length,
        viewport: { width: viewport.width, height: viewport.height },
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
