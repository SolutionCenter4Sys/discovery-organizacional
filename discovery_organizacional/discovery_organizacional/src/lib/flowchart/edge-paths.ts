import { curveCatmullRom, line } from "d3-shape";

export interface PathPoint {
  x: number;
  y: number;
}

export interface EdgeEndpoints {
  sourceX: number;
  sourceY: number;
  targetX: number;
  targetY: number;
}

function midpoint(endpoints: EdgeEndpoints): PathPoint {
  return {
    x: (endpoints.sourceX + endpoints.targetX) / 2,
    y: (endpoints.sourceY + endpoints.targetY) / 2,
  };
}

function perpendicularOffset(
  endpoints: EdgeEndpoints,
  t: number,
  offset: number
): PathPoint {
  const x = endpoints.sourceX + (endpoints.targetX - endpoints.sourceX) * t;
  const y = endpoints.sourceY + (endpoints.targetY - endpoints.sourceY) * t;
  const dx = endpoints.targetX - endpoints.sourceX;
  const dy = endpoints.targetY - endpoints.sourceY;
  const len = Math.hypot(dx, dy) || 1;
  return {
    x: x + (-dy / len) * offset,
    y: y + (dx / len) * offset,
  };
}

export function computeDefaultControlPoints(
  endpoints: EdgeEndpoints,
  edgeType: "bezier" | "step" | "catmullrom"
): PathPoint[] {
  switch (edgeType) {
    case "bezier":
      return [
        perpendicularOffset(endpoints, 0.33, 30),
        perpendicularOffset(endpoints, 0.67, -30),
      ];
    case "step":
      return [midpoint(endpoints)];
    case "catmullrom":
      return [
        { x: endpoints.sourceX, y: endpoints.sourceY },
        midpoint(endpoints),
        { x: endpoints.targetX, y: endpoints.targetY },
      ];
    default: {
      const _exhaustive: never = edgeType;
      void _exhaustive;
      return [midpoint(endpoints)];
    }
  }
}

export function buildBezierPathWithControls(
  endpoints: EdgeEndpoints,
  controlPoints: [PathPoint, PathPoint]
): [string, number, number] {
  const { sourceX, sourceY, targetX, targetY } = endpoints;
  const [cp1, cp2] = controlPoints;
  const pathD = `M ${sourceX} ${sourceY} C ${cp1.x} ${cp1.y}, ${cp2.x} ${cp2.y}, ${targetX} ${targetY}`;
  const mid = midpoint(endpoints);
  return [pathD, mid.x, mid.y];
}

export function buildStepPathWithWaypoints(
  endpoints: EdgeEndpoints,
  waypoints: PathPoint[]
): [string, number, number] {
  const { sourceX, sourceY, targetX, targetY } = endpoints;
  const points = [{ x: sourceX, y: sourceY }, ...waypoints, { x: targetX, y: targetY }];
  let pathD = `M ${points[0]!.x} ${points[0]!.y}`;
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1]!;
    const curr = points[i]!;
    const useHorizontal = Math.abs(curr.x - prev.x) >= Math.abs(curr.y - prev.y);
    if (useHorizontal) {
      pathD += ` L ${curr.x} ${prev.y} L ${curr.x} ${curr.y}`;
    } else {
      pathD += ` L ${prev.x} ${curr.y} L ${curr.x} ${curr.y}`;
    }
  }
  const mid = midpoint(endpoints);
  return [pathD, mid.x, mid.y];
}

export function buildCatmullRomPath(points: PathPoint[]): [string, number, number] {
  const pathGen = line<PathPoint>()
    .x((d) => d.x)
    .y((d) => d.y)
    .curve(curveCatmullRom);
  const pathD = pathGen(points) ?? "";
  const midIdx = Math.floor(points.length / 2);
  const mid = points[midIdx] ?? points[0] ?? { x: 0, y: 0 };
  return [pathD, mid.x, mid.y];
}
