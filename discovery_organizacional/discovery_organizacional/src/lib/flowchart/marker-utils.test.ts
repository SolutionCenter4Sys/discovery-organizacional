import { MarkerType } from "@xyflow/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@xyflow/react", () => ({
  MarkerType: {
    Arrow: "arrow",
    ArrowClosed: "arrowclosed",
  },
}));

import {
  fromEdgeMarkerJson,
  markerFromPreset,
  toEdgeMarkerJson,
} from "./marker-utils";

describe("marker-utils", () => {
  it("round-trip preserva type, color e dimensões", () => {
    const runtime = {
      type: MarkerType.Arrow,
      color: "#8b95a8",
      width: 16,
      height: 16,
    };
    const json = toEdgeMarkerJson(runtime);
    expect(json).toEqual({
      type: "arrow",
      color: "#8b95a8",
      width: 16,
      height: 16,
    });
    const back = fromEdgeMarkerJson(json);
    expect(back?.type).toBe(MarkerType.Arrow);
    expect(back?.color).toBe("#8b95a8");
    expect(back?.width).toBe(16);
  });

  it('preset "none" retorna undefined', () => {
    expect(markerFromPreset("none")).toBeUndefined();
  });

  it("rejeita type desconhecido no JSON", () => {
    expect(fromEdgeMarkerJson({ type: "invalid" })).toBeUndefined();
  });
});
