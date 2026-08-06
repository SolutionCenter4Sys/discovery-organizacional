import type { ImportBBox, ImportEdge, ImportNode } from "../types";

export interface ViewBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function snapTolerancePx(viewBox: ViewBox): number {
  return Math.hypot(viewBox.width, viewBox.height) * 0.05;
}

export function collectMarkerIds(defsChildren: { attributes?: Record<string, string> }[]): Set<string> {
  const ids = new Set<string>();
  for (const el of defsChildren) {
    const id = el.attributes?.id;
    if (id) ids.add(id);
  }
  return ids;
}

export function hasArrowMarker(
  attrs: Record<string, string>,
  markerIds: Set<string>
): boolean {
  const markerEnd = attrs["marker-end"] ?? attrs.markerEnd;
  if (!markerEnd) return false;
  const match = markerEnd.match(/url\(#([^)]+)\)/);
  if (!match?.[1]) return false;
  return markerIds.has(match[1]);
}

export function edgeStyleFromStroke(
  attrs: Record<string, string>
): "solid" | "dashed" {
  const dash = attrs["stroke-dasharray"] ?? attrs.strokeDasharray;
  return dash && dash !== "none" ? "dashed" : "solid";
}

interface NearestResult {
  node: ImportNode;
  distance: number;
  ambiguous: boolean;
}

function distanceToBbox(
  point: { x: number; y: number },
  bbox: ImportBBox
): number {
  const cx = Math.min(
    Math.max(point.x, bbox.x),
    bbox.x + bbox.width
  );
  const cy = Math.min(
    Math.max(point.y, bbox.y),
    bbox.y + bbox.height
  );
  return Math.hypot(point.x - cx, point.y - cy);
}

function nearestNode(
  point: { x: number; y: number },
  nodes: ImportNode[],
  tolerance: number
): NearestResult | null {
  let best: NearestResult | null = null;

  for (const node of nodes) {
    if (!node.bbox) continue;
    const distance = distanceToBbox(point, node.bbox);
    if (distance > tolerance) continue;

    if (!best || distance < best.distance - 0.001) {
      best = { node, distance, ambiguous: false };
    } else if (best && Math.abs(distance - best.distance) <= 0.001) {
      best = { node: best.node, distance: best.distance, ambiguous: true };
    }
  }

  return best;
}

export function resolveEdgeEndpoints(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  nodes: ImportNode[],
  tolerance: number,
  warnings: string[]
): { source: string; target: string } | null {
  const start = nearestNode({ x: x1, y: y1 }, nodes, tolerance);
  const end = nearestNode({ x: x2, y: y2 }, nodes, tolerance);

  if (!start || !end || start.ambiguous || end.ambiguous) {
    warnings.push(
      "Conector omitido: endpoint ambíguo — dois ou mais nós equidistantes dentro da tolerância."
    );
    return null;
  }
  if (start.node.id === end.node.id) return null;
  return { source: start.node.id, target: end.node.id };
}

export function parseLineEndpoints(attrs: Record<string, string>): {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
} | null {
  const x1 = Number(attrs.x1);
  const y1 = Number(attrs.y1);
  const x2 = Number(attrs.x2);
  const y2 = Number(attrs.y2);
  if ([x1, y1, x2, y2].some((n) => Number.isNaN(n))) return null;
  return { x1, y1, x2, y2 };
}

export function bboxFromAttrs(attrs: Record<string, string>): ImportBBox | undefined {
  if (attrs.x !== undefined && attrs.y !== undefined && attrs.width && attrs.height) {
    return {
      x: Number(attrs.x),
      y: Number(attrs.y),
      width: Number(attrs.width),
      height: Number(attrs.height),
    };
  }
  if (attrs.cx !== undefined && attrs.cy !== undefined && attrs.rx && attrs.ry) {
    const cx = Number(attrs.cx);
    const cy = Number(attrs.cy);
    const rx = Number(attrs.rx);
    const ry = Number(attrs.ry);
    return { x: cx - rx, y: cy - ry, width: rx * 2, height: ry * 2 };
  }
  if (attrs.cx !== undefined && attrs.cy !== undefined && attrs.r) {
    const cx = Number(attrs.cx);
    const cy = Number(attrs.cy);
    const r = Number(attrs.r);
    return { x: cx - r, y: cy - r, width: r * 2, height: r * 2 };
  }
  if (attrs.points) {
    const nums = attrs.points
      .trim()
      .split(/[\s,]+/)
      .map(Number)
      .filter((n) => !Number.isNaN(n));
    const xs: number[] = [];
    const ys: number[] = [];
    for (let i = 0; i + 1 < nums.length; i += 2) {
      xs.push(nums[i]!);
      ys.push(nums[i + 1]!);
    }
    if (xs.length === 0) return undefined;
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
  }
  return undefined;
}

export function buildImportEdge(
  id: string,
  endpoints: { source: string; target: string },
  attrs: Record<string, string>,
  label?: string
): ImportEdge {
  return {
    id,
    source: endpoints.source,
    target: endpoints.target,
    label,
    style: edgeStyleFromStroke(attrs),
  };
}
