import { describe, expect, it } from "vitest";
import {
  EDGE_STROKE_WIDTH_BASE,
  EDGE_STROKE_WIDTH_HOVER,
  EDGE_STROKE_WIDTH_SELECTED,
  mergeEdgeVisualStyle,
} from "./edge-visual-styles";

describe("mergeEdgeVisualStyle", () => {
  it("base only → stroke default e strokeWidth base", () => {
    const style = mergeEdgeVisualStyle({
      baseStyle: {},
      isHovered: false,
      isSelected: false,
      isException: false,
    });
    expect(style.stroke).toBe("var(--flow-edge-default)");
    expect(style.strokeWidth).toBe(EDGE_STROKE_WIDTH_BASE);
  });

  it("hover true, selected false → stroke hover e espessura incrementada", () => {
    const style = mergeEdgeVisualStyle({
      baseStyle: {},
      isHovered: true,
      isSelected: false,
      isException: false,
    });
    expect(style.stroke).toBe("var(--flow-edge-hover)");
    expect(style.strokeWidth).toBe(EDGE_STROKE_WIDTH_HOVER);
    expect(style.strokeWidth as number).toBeGreaterThan(EDGE_STROKE_WIDTH_BASE);
  });

  it("selected prevalece sobre hover", () => {
    const style = mergeEdgeVisualStyle({
      baseStyle: {},
      isHovered: true,
      isSelected: true,
      isException: false,
    });
    expect(style.stroke).toBe("var(--flow-edge-selected)");
    expect(style.strokeWidth).toBe(EDGE_STROKE_WIDTH_SELECTED);
    expect(style.strokeWidth as number).toBeGreaterThan(EDGE_STROKE_WIDTH_HOVER);
  });

  it("kind exception preserva strokeDasharray em hover e selected", () => {
    const hover = mergeEdgeVisualStyle({
      baseStyle: { stroke: "var(--flow-edge-exception)" },
      isHovered: true,
      isSelected: false,
      isException: true,
    });
    expect(hover.strokeDasharray).toBe("5 5");

    const selected = mergeEdgeVisualStyle({
      baseStyle: { stroke: "var(--flow-edge-exception)" },
      isHovered: false,
      isSelected: true,
      isException: true,
    });
    expect(selected.strokeDasharray).toBe("5 5");
  });
});
