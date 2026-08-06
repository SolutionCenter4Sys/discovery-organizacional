/**
 * Associação espacial de anotações contextuais ao card mais próximo (LAY-02).
 */
import { overlapArea } from "../extractors/pdf-node-utils";
import type { ImportAnnotation, ImportBBox, ImportNode } from "../types";

export interface AttachAnnotationsResult {
  annotations: ImportAnnotation[];
  warnings: string[];
}

function centroid(bbox: ImportBBox): { x: number; y: number } {
  return {
    x: bbox.x + bbox.width / 2,
    y: bbox.y + bbox.height / 2,
  };
}

function centroidDistance(a: ImportBBox, b: ImportBBox): number {
  const ca = centroid(a);
  const cb = centroid(b);
  return Math.hypot(ca.x - cb.x, ca.y - cb.y);
}

function applyFrameOrigin(
  bbox: ImportBBox,
  frameOrigin?: { x: number; y: number }
): ImportBBox {
  if (!frameOrigin) return bbox;
  return {
    ...bbox,
    x: bbox.x - frameOrigin.x,
    y: bbox.y - frameOrigin.y,
  };
}

/**
 * Resolve attachToNodeId por overlap de bbox; preserva ids explícitos válidos.
 */
export function attachAnnotationsToNodes(
  annotations: ImportAnnotation[],
  nodes: ImportNode[],
  frameOrigin?: { x: number; y: number }
): AttachAnnotationsResult {
  const warnings: string[] = [];
  const nodeIds = new Set(nodes.map((n) => n.id));
  const nodesWithBbox = nodes.filter((n) => n.bbox);

  const resolved: ImportAnnotation[] = annotations.map((annotation) => {
    if (
      annotation.attachToNodeId &&
      nodeIds.has(annotation.attachToNodeId)
    ) {
      return { ...annotation };
    }

    const annBbox = annotation.bbox;
    if (!annBbox || nodesWithBbox.length === 0) {
      warnings.push("Anotação sem card pai próximo");
      return { ...annotation };
    }

    const adjustedAnn = applyFrameOrigin(annBbox, frameOrigin);

    let bestId: string | undefined;
    let bestOverlap = 0;
    let bestDistance = Number.POSITIVE_INFINITY;

    for (const node of nodesWithBbox) {
      const nodeBbox = applyFrameOrigin(node.bbox!, frameOrigin);
      const overlap = overlapArea(adjustedAnn, nodeBbox);
      const distance = centroidDistance(adjustedAnn, nodeBbox);

      if (
        overlap > bestOverlap ||
        (overlap === bestOverlap && overlap > 0 && distance < bestDistance) ||
        (overlap === 0 && bestOverlap === 0 && distance < bestDistance)
      ) {
        bestOverlap = overlap;
        bestDistance = distance;
        bestId = node.id;
      }
    }

    if (!bestId || bestOverlap === 0) {
      warnings.push("Anotação sem card pai próximo");
      return { ...annotation };
    }

    return { ...annotation, attachToNodeId: bestId };
  });

  return { annotations: resolved, warnings };
}
