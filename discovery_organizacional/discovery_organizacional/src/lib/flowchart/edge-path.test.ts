import { describe, expect, it, vi } from "vitest";
import { getPathFor } from "./edge-path";

vi.mock("@xyflow/react", () => ({
  getBezierPath: vi.fn(() => ["M bezier", 1, 2, 3, 4] as const),
  getStraightPath: vi.fn(() => ["M straight", 5, 6, 7, 8] as const),
  getSmoothStepPath: vi.fn((args: { borderRadius?: number }) =>
    args.borderRadius === 0
      ? (["M step", 9, 10, 11, 12] as const)
      : (["M smooth", 13, 14, 15, 16] as const)
  ),
}));

const args = {
  sourceX: 0,
  sourceY: 0,
  targetX: 100,
  targetY: 50,
  sourcePosition: "right" as const,
  targetPosition: "left" as const,
};

describe("getPathFor", () => {
  it('type "step" usa getSmoothStepPath com borderRadius 0', () => {
    const [path] = getPathFor("step", args);
    expect(path).toBe("M step");
  });

  it("switch exhaustivo cobre tipos conhecidos", () => {
    expect(getPathFor("bezier", args)[0]).toBe("M bezier");
    expect(getPathFor("straight", args)[0]).toBe("M straight");
    expect(getPathFor("smoothstep", args)[0]).toBe("M smooth");
    expect(getPathFor("default", args)[0]).toBe("M smooth");
  });
});
