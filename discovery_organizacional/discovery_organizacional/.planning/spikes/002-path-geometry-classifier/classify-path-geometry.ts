/**
 * Spike 002 — classifica geometria de paths fechados (retângulo, losango, elipse).
 * Reutilizável para operadores PDF (constructPath) e SVG <path>.
 */

export type PathGeometry =
  | "rectangle"
  | "rhombus"
  | "ellipse"
  | "line"
  | "unknown";

export interface Point {
  x: number;
  y: number;
}

export interface ClassifiedShape {
  geometry: PathGeometry;
  bbox: { x: number; y: number; width: number; height: number };
  vertices: Point[];
  confidence: number;
}

const TOLERANCE = 0.08;

function bboxFromPoints(pts: Point[]) {
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  return {
    x: minX,
    y: minY,
    width: maxX - minX,
    height: maxY - minY,
    cx: (minX + maxX) / 2,
    cy: (minY + maxY) / 2,
  };
}

function dist(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function isAxisAlignedRectangle(pts: Point[]): boolean {
  if (pts.length !== 4) return false;
  const bb = bboxFromPoints(pts);
  if (bb.width <= 0 || bb.height <= 0) return false;

  for (const p of pts) {
    const onLeft = Math.abs(p.x - bb.x) < bb.width * TOLERANCE;
    const onRight = Math.abs(p.x - (bb.x + bb.width)) < bb.width * TOLERANCE;
    const onTop = Math.abs(p.y - bb.y) < bb.height * TOLERANCE;
    const onBottom = Math.abs(p.y - (bb.y + bb.height)) < bb.height * TOLERANCE;
    if (!((onLeft || onRight) && (onTop || onBottom))) return false;
  }
  return true;
}

function isRhombus(pts: Point[]): boolean {
  if (pts.length !== 4) return false;
  const bb = bboxFromPoints(pts);
  if (bb.width <= 0 || bb.height <= 0) return false;

  const ratio = bb.width / bb.height;
  if (ratio < 0.4 || ratio > 2.5) return false;

  const cx = bb.x + bb.width / 2;
  const cy = bb.y + bb.height / 2;
  const onHorizontal = pts.filter((p) => Math.abs(p.y - cy) < bb.height * 0.18);
  const onVertical = pts.filter((p) => Math.abs(p.x - cx) < bb.width * 0.18);
  return onHorizontal.length >= 2 && onVertical.length >= 2;
}

function isEllipseLike(pts: Point[]): boolean {
  if (pts.length < 6) return false;
  const bb = bboxFromPoints(pts);
  if (bb.width <= 0 || bb.height <= 0) return false;

  const cx = bb.x + bb.width / 2;
  const cy = bb.y + bb.height / 2;
  const rx = bb.width / 2;
  const ry = bb.height / 2;

  let onBoundary = 0;
  for (const p of pts) {
    const nx = (p.x - cx) / rx;
    const ny = (p.y - cy) / ry;
    const r = nx * nx + ny * ny;
    if (Math.abs(r - 1) < 0.35) onBoundary++;
  }
  return onBoundary / pts.length >= 0.6;
}

function isOpenLine(pts: Point[]): boolean {
  if (pts.length < 2) return false;
  const bb = bboxFromPoints(pts);
  const len = dist(pts[0]!, pts[pts.length - 1]!);
  const diag = Math.hypot(bb.width, bb.height);
  return diag > 0 && len / diag > 0.85 && pts.length <= 3;
}

/** Classifica um path fechado ou segmento de linha. */
export function classifyPathGeometry(pts: Point[]): ClassifiedShape {
  const bb = bboxFromPoints(pts);
  const bbox = { x: bb.x, y: bb.y, width: bb.width, height: bb.height };

  if (pts.length < 2) {
    return { geometry: "unknown", bbox, vertices: pts, confidence: 0 };
  }

  if (isOpenLine(pts)) {
    return { geometry: "line", bbox, vertices: pts, confidence: 0.9 };
  }

  if (pts.length === 4 && isAxisAlignedRectangle(pts)) {
    return { geometry: "rectangle", bbox, vertices: pts, confidence: 0.95 };
  }

  if (pts.length === 4 && isRhombus(pts)) {
    return { geometry: "rhombus", bbox, vertices: pts, confidence: 0.9 };
  }

  if (isEllipseLike(pts)) {
    return { geometry: "ellipse", bbox, vertices: pts, confidence: 0.85 };
  }

  return { geometry: "unknown", bbox, vertices: pts, confidence: 0.2 };
}

/** Converte operador PDF `re` (x,y,w,h) em retângulo. */
export function classifyPdfRect(
  x: number,
  y: number,
  w: number,
  h: number
): ClassifiedShape {
  const pts: Point[] = [
    { x, y },
    { x: x + w, y },
    { x: x + w, y: y + h },
    { x, y: y + h },
  ];
  return {
    geometry: "rectangle",
    bbox: { x, y, width: w, height: h },
    vertices: pts,
    confidence: 0.98,
  };
}
