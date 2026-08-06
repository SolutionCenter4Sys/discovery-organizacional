/**
 * Posicionamento de rótulo de edge (EDGE-09).
 * resolveLabelPosition é pura; projectPointOntoPath usa DOM (client-only).
 */

export interface LabelOffset {
  x: number;
  y: number;
}

export function resolveLabelPosition(
  defaultX: number,
  defaultY: number,
  labelOffset?: LabelOffset,
  pathD?: string
): LabelOffset {
  if (labelOffset !== undefined) {
    if (pathD) {
      return projectPointOntoPath(pathD, labelOffset.x, labelOffset.y);
    }
    return { x: labelOffset.x, y: labelOffset.y };
  }
  return { x: defaultX, y: defaultY };
}

/**
 * Projeta um ponto (flow space) no path SVG mais próximo.
 * Amostragem + refinamento terciário (~20 steps + busca local).
 */
export function projectPointOntoPath(
  pathD: string,
  x: number,
  y: number
): LabelOffset {
  if (typeof document === "undefined") {
    return { x, y };
  }

  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", pathD);

  const totalLength = path.getTotalLength();
  if (totalLength === 0) {
    return { x, y };
  }

  const steps = 20;
  let bestT = 0;
  let bestDist = Infinity;
  let bestPoint: LabelOffset = { x, y };

  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * totalLength;
    const pt = path.getPointAtLength(t);
    const dist = (pt.x - x) ** 2 + (pt.y - y) ** 2;
    if (dist < bestDist) {
      bestDist = dist;
      bestT = t;
      bestPoint = { x: pt.x, y: pt.y };
    }
  }

  const segment = totalLength / steps;
  let lo = Math.max(0, bestT - segment);
  let hi = Math.min(totalLength, bestT + segment);

  for (let i = 0; i < 10; i++) {
    const mid1 = lo + (hi - lo) / 3;
    const mid2 = hi - (hi - lo) / 3;
    const p1 = path.getPointAtLength(mid1);
    const p2 = path.getPointAtLength(mid2);
    const d1 = (p1.x - x) ** 2 + (p1.y - y) ** 2;
    const d2 = (p2.x - x) ** 2 + (p2.y - y) ** 2;
    if (d1 < d2) {
      hi = mid2;
      if (d1 < bestDist) {
        bestDist = d1;
        bestPoint = { x: p1.x, y: p1.y };
      }
    } else {
      lo = mid1;
      if (d2 < bestDist) {
        bestDist = d2;
        bestPoint = { x: p2.x, y: p2.y };
      }
    }
  }

  return bestPoint;
}
