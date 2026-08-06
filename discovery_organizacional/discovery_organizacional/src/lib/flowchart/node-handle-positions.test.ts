import { describe, expect, it } from "vitest";
import { getHandlePlacement } from "./node-handle-positions";

describe("node-handle-positions", () => {
  it('Test 1: getHandlePlacement("diamond", "top") → { left: "50%", top: "0%" }', () => {
    expect(getHandlePlacement("diamond", "top")).toEqual({
      left: "50%",
      top: "0%",
    });
  });

  it('Test 2: getHandlePlacement("diamond", "right") → { left: "100%", top: "50%" }', () => {
    expect(getHandlePlacement("diamond", "right")).toEqual({
      left: "100%",
      top: "50%",
    });
  });

  it('Test 3: getHandlePlacement("parallelogram", "top") → { left: "55%", top: "0%" }', () => {
    expect(getHandlePlacement("parallelogram", "top")).toEqual({
      left: "55%",
      top: "0%",
    });
  });

  it('Test 4: getHandlePlacement("parallelogram", "left") → { left: "5%", top: "50%" }', () => {
    expect(getHandlePlacement("parallelogram", "left")).toEqual({
      left: "5%",
      top: "50%",
    });
  });

  it('Test 5: getHandlePlacement("circle", "bottom") → { left: "50%", top: "100%" }', () => {
    expect(getHandlePlacement("circle", "bottom")).toEqual({
      left: "50%",
      top: "100%",
    });
  });

  it('Test 6: getHandlePlacement("rect", "top") → null', () => {
    expect(getHandlePlacement("rect", "top")).toBeNull();
  });

  it('getHandlePlacement("card", "top") → null', () => {
    expect(getHandlePlacement("card", "top")).toBeNull();
  });
});
