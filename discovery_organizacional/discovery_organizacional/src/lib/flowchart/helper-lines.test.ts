import { describe, expect, it } from "vitest";
import {
  computeHelperLines,
  getNodeBounds,
  getSnapPosition,
  SNAP_DISTANCE,
  type AlignableNode,
} from "./helper-lines";

function node(
  id: string,
  x: number,
  y: number,
  opts?: Partial<AlignableNode>
): AlignableNode {
  return {
    id,
    type: "action",
    position: { x, y },
    width: 140,
    height: 52,
    ...opts,
  };
}

describe("helper-lines", () => {
  it("Test 1: centros Y a 3px → snap y alinhado ao centro de referência", () => {
    const dragged = node("d", 0, 100);
    const ref = node("r", 200, 103);
    const lines = computeHelperLines(dragged, [ref]);
    expect(lines.horizontal).toBeDefined();
    const snap = getSnapPosition(dragged, lines);
    expect(snap?.y).toBe(getNodeBounds(ref).centerY - dragged.height! / 2);
  });

  it("Test 2: borda esquerda dentro de 4px → snap x da borda esquerda", () => {
    const dragged = node("d", 102, 0);
    const ref = node("r", 100, 200);
    const lines = computeHelperLines(dragged, [ref]);
    expect(lines.vertical).toBeDefined();
    const snap = getSnapPosition(dragged, lines);
    expect(snap?.x).toBe(100);
  });

  it("Test 3: exclui nó em drag e lanes do cálculo", () => {
    const dragged = node("d", 0, 0);
    const lane = node("lane-1", 0, 0, { type: "lane" });
    const lines = computeHelperLines(dragged, [lane]);
    expect(lines.horizontal).toBeUndefined();
    expect(lines.vertical).toBeUndefined();
    expect(getSnapPosition(dragged, lines)).toBeUndefined();
  });

  it("Test 4: distância 10px → sem snap", () => {
    const dragged = node("d", 50, 50);
    const ref = node("r", 65, 65);
    const lines = computeHelperLines(dragged, [ref], SNAP_DISTANCE);
    expect(lines.horizontal).toBeUndefined();
    expect(lines.vertical).toBeUndefined();
    expect(getSnapPosition(dragged, lines)).toBeUndefined();
  });

  it("Test 5: computeHelperLines retorna H e/ou V dentro do threshold", () => {
    const dragged = node("d", 50, 50);
    const ref = node("r", 52, 52);
    const lines = computeHelperLines(dragged, [ref]);
    expect(lines.horizontal ?? lines.vertical).toBeDefined();
  });

  it("Test 6: decision sem width usa fallback 200×130", () => {
    const bounds = getNodeBounds({
      id: "d",
      type: "decision",
      position: { x: 0, y: 0 },
    });
    expect(bounds.width).toBe(200);
    expect(bounds.height).toBe(130);
    expect(bounds.centerX).toBe(100);
    expect(bounds.centerY).toBe(65);
  });
});
