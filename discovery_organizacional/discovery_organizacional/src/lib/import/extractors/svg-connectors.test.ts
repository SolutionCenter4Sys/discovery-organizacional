import { describe, expect, it } from "vitest";
import type { ImportNode } from "../types";
import {
  edgeStyleFromStroke,
  hasArrowMarker,
  resolveEdgeEndpoints,
  snapTolerancePx,
} from "./svg-connectors";

describe("svg-connectors", () => {
  it("snapTolerancePx usa 5% da diagonal do viewBox", () => {
    const tol = snapTolerancePx({ x: 0, y: 0, width: 1000, height: 1000 });
    expect(tol).toBeCloseTo(Math.hypot(1000, 1000) * 0.05, 2);
  });

  it("hasArrowMarker exige marker-end válido", () => {
    const markers = new Set(["arrow"]);
    expect(
      hasArrowMarker({ "marker-end": "url(#arrow)" }, markers)
    ).toBe(true);
    expect(hasArrowMarker({}, markers)).toBe(false);
  });

  it("edgeStyleFromStroke mapeia dash", () => {
    expect(edgeStyleFromStroke({ "stroke-dasharray": "4 2" })).toBe("dashed");
    expect(edgeStyleFromStroke({})).toBe("solid");
  });

  it("resolveEdgeEndpoints omite aresta ambígua", () => {
    const nodes: ImportNode[] = [
      {
        id: "a",
        label: "A",
        shape: "rectangle",
        bbox: { x: 100, y: 80, width: 50, height: 50 },
      },
      {
        id: "b",
        label: "B",
        shape: "rectangle",
        bbox: { x: 105, y: 85, width: 50, height: 50 },
      },
    ];
    const warnings: string[] = [];
    const result = resolveEdgeEndpoints(120, 105, 300, 300, nodes, 30, warnings);
    expect(result).toBeNull();
    expect(warnings.some((w) => /ambíguo/i.test(w))).toBe(true);
  });
});
