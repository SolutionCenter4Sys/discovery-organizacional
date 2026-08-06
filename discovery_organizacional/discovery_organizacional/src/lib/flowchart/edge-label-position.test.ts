import { describe, expect, it } from "vitest";
import { resolveLabelPosition } from "./edge-label-position";

describe("resolveLabelPosition", () => {
  it("sem labelOffset retorna posição default", () => {
    expect(resolveLabelPosition(10, 20, undefined)).toEqual({ x: 10, y: 20 });
  });

  it("com labelOffset retorna offset explícito", () => {
    expect(resolveLabelPosition(10, 20, { x: 30, y: 40 })).toEqual({
      x: 30,
      y: 40,
    });
  });
});
