import type { ImportBBox, ImportNode } from "../types";
import type { TextRun } from "./pdf-page-context";

export function overlapArea(a: ImportBBox, b: ImportBBox): number {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.width, b.x + b.width);
  const y2 = Math.min(a.y + a.height, b.y + b.height);
  if (x2 <= x || y2 <= y) return 0;
  return (x2 - x) * (y2 - y);
}

/** Cards Miro exportados como faixas finas com texto dentro. */
export function isCardLikePdfShape(bbox: ImportBBox, label: string): boolean {
  const area = bbox.width * bbox.height;
  if (area < 30) return false;
  if (label.trim().length >= 3) {
    return bbox.width >= 6 && bbox.height >= 4;
  }
  return area >= 120;
}

export function dedupePdfNodes(nodes: ImportNode[]): ImportNode[] {
  const kept: ImportNode[] = [];

  for (const node of nodes) {
    if (!node.bbox) {
      kept.push(node);
      continue;
    }

    const prefix = node.label.trim().slice(0, 40).toLowerCase();
    const dupIdx = kept.findIndex((k) => {
      if (!k.bbox || prefix.length < 3) return false;
      if (k.label.trim().slice(0, 40).toLowerCase() !== prefix) return false;
      const dist = Math.hypot(k.bbox.x - node.bbox!.x, k.bbox.y - node.bbox!.y);
      return dist < 35;
    });

    if (dupIdx === -1) {
      kept.push(node);
      continue;
    }

    const existing = kept[dupIdx]!;
    if (node.label.length > existing.label.length) {
      kept[dupIdx] = node;
    }
  }

  return kept;
}

export function addOrphanTextNodes(
  flowTexts: TextRun[],
  existingNodes: ImportNode[]
): ImportNode[] {
  const usedTextIdx = new Set<number>();

  for (const node of existingNodes) {
    if (!node.bbox) continue;
    flowTexts.forEach((t, idx) => {
      const cx = t.x + t.width / 2;
      const cy = t.y + t.height / 2;
      if (
        cx >= node.bbox!.x - 2 &&
        cx <= node.bbox!.x + node.bbox!.width + 2 &&
        cy >= node.bbox!.y - 2 &&
        cy <= node.bbox!.y + node.bbox!.height + 2
      ) {
        usedTextIdx.add(idx);
      }
    });
  }

  const extras: ImportNode[] = [];
  for (let i = 0; i < flowTexts.length; i++) {
    if (usedTextIdx.has(i)) continue;
    const t = flowTexts[i]!;
    if (t.str.length < 4) continue;

    const bbox: ImportBBox = {
      x: t.x - 4,
      y: t.y - 2,
      width: Math.max(t.width + 8, 40),
      height: Math.max(t.height + 4, 14),
    };

    const overlapsExisting = existingNodes.some(
      (n) => n.bbox && overlapArea(n.bbox, bbox) > bbox.width * bbox.height * 0.45
    );
    if (overlapsExisting) continue;

    extras.push({
      id: `pt-${extras.length}`,
      label: t.str,
      shape: "rectangle",
      bbox,
    });
  }

  return extras;
}
