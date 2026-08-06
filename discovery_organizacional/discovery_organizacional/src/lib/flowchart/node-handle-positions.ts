/**
 * Coordenadas % de handles por shape BPM (CONN-05).
 * Polígonos devem permanecer sincronizados com `shapeMetaFor` em node-frame.tsx.
 */

export type NodeShape =
  | "rect"
  | "circle"
  | "diamond"
  | "parallelogram"
  | "card";

export type HandleSide = "top" | "right" | "bottom" | "left";

export interface HandlePlacement {
  left: string;
  top: string;
}

const DIAMOND_PLACEMENTS: Record<HandleSide, HandlePlacement> = {
  top: { left: "50%", top: "0%" },
  right: { left: "100%", top: "50%" },
  bottom: { left: "50%", top: "100%" },
  left: { left: "0%", top: "50%" },
};

const PARALLELOGRAM_PLACEMENTS: Record<HandleSide, HandlePlacement> = {
  top: { left: "55%", top: "0%" },
  right: { left: "95%", top: "50%" },
  bottom: { left: "45%", top: "100%" },
  left: { left: "5%", top: "50%" },
};

const CIRCLE_PLACEMENTS: Record<HandleSide, HandlePlacement> = {
  top: { left: "50%", top: "0%" },
  right: { left: "100%", top: "50%" },
  bottom: { left: "50%", top: "100%" },
  left: { left: "0%", top: "50%" },
};

export function getHandlePlacement(
  shape: NodeShape,
  side: HandleSide
): HandlePlacement | null {
  switch (shape) {
    case "diamond":
      return DIAMOND_PLACEMENTS[side];
    case "parallelogram":
      return PARALLELOGRAM_PLACEMENTS[side];
    case "circle":
      return CIRCLE_PLACEMENTS[side];
    case "rect":
    case "card":
      return null;
    default: {
      const _exhaustive: never = shape;
      return _exhaustive;
    }
  }
}
