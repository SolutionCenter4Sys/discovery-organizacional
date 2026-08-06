import type { CSSProperties } from "react";

export const EDGE_STROKE_WIDTH_BASE = 1.5;
export const EDGE_STROKE_WIDTH_HOVER = 2;
export const EDGE_STROKE_WIDTH_SELECTED = 2.5;

export interface MergeEdgeVisualStyleOptions {
  baseStyle?: CSSProperties;
  isHovered: boolean;
  isSelected: boolean;
  isException: boolean;
}

/**
 * Combina estilo base da edge com estados hover/selected (EDGE-10).
 * Selected prevalece sobre hover; exception preserva strokeDasharray.
 */
export function mergeEdgeVisualStyle({
  baseStyle,
  isHovered,
  isSelected,
  isException,
}: MergeEdgeVisualStyleOptions): CSSProperties {
  const baseStroke =
    (baseStyle?.stroke as string | undefined) ??
    (isException ? "var(--flow-edge-exception)" : "var(--flow-edge-default)");

  let stroke = baseStroke;
  let strokeWidth =
    (baseStyle?.strokeWidth as number | undefined) ?? EDGE_STROKE_WIDTH_BASE;

  if (isSelected) {
    stroke = isException
      ? "var(--flow-edge-exception)"
      : "var(--flow-edge-selected)";
    strokeWidth = EDGE_STROKE_WIDTH_SELECTED;
  } else if (isHovered) {
    stroke = isException
      ? "var(--flow-edge-exception)"
      : "var(--flow-edge-hover)";
    strokeWidth = EDGE_STROKE_WIDTH_HOVER;
  }

  const dash = isException
    ? "5 5"
    : (baseStyle?.strokeDasharray as string | undefined);

  return {
    ...baseStyle,
    stroke,
    strokeWidth,
    ...(dash !== undefined ? { strokeDasharray: dash } : {}),
  };
}
