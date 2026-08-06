import type { ImportNodeShape } from "../types";

const SHAPE_TAGS = new Set([
  "rect",
  "ellipse",
  "circle",
  "polygon",
  "path",
  "foreignobject",
]);

export function classifySvgElement(
  tag: string,
  attrs: Record<string, string>,
  points?: string
): ImportNodeShape {
  const t = tag.toLowerCase();
  if (t === "rect") return "rectangle";
  if (t === "ellipse" || t === "circle") return "ellipse";
  if (t === "polygon" || t === "path") {
    if (isRhombusPolygon(points ?? attrs.d ?? "")) return "rhombus";
    if (t === "path") return "unknown";
    return "unknown";
  }
  if (t === "foreignobject") {
    const fill = (attrs.fill ?? attrs["data-fill"] ?? "").toLowerCase();
    if (
      fill.includes("yellow") ||
      fill.includes("#ff") ||
      fill.includes("sticky")
    ) {
      return "sticky";
    }
    return "card";
  }
  return "unknown";
}

/** Losango: 4 vértices com aspecto diamante (bounding box w≈h). */
export function isRhombusPolygon(pointsOrD: string): boolean {
  const nums = pointsOrD
    .replace(/[MLZz]/g, " ")
    .split(/[\s,]+/)
    .map(Number)
    .filter((n) => !Number.isNaN(n));

  if (nums.length < 8) return false;

  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i + 1 < nums.length; i += 2) {
    xs.push(nums[i]!);
    ys.push(nums[i + 1]!);
  }

  if (xs.length !== 4) return false;

  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const w = maxX - minX;
  const h = maxY - minY;
  if (w <= 0 || h <= 0) return false;

  const ratio = w / h;
  if (ratio < 0.5 || ratio > 2) return false;

  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const onHorizontal = xs.filter((x, i) => Math.abs(ys[i]! - cy) < h * 0.15);
  const onVertical = ys.filter((y, i) => Math.abs(xs[i]! - cx) < w * 0.15);
  return onHorizontal.length >= 2 && onVertical.length >= 2;
}

export function isShapeTag(tag: string): boolean {
  return SHAPE_TAGS.has(tag.toLowerCase());
}
