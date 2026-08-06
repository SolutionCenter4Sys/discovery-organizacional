import { describe, expect, it } from "vitest";
import {
  classifyPathGeometry,
  classifyPdfRect,
  type Point,
} from "./classify-path-geometry";

describe("classify-path-geometry (spike 002)", () => {
  it("classifica retângulo axis-aligned", () => {
    const pts: Point[] = [
      { x: 40, y: 120 },
      { x: 140, y: 120 },
      { x: 140, y: 170 },
      { x: 40, y: 170 },
    ];
    expect(classifyPathGeometry(pts).geometry).toBe("rectangle");
  });

  it("classifica losango (4 vértices diamante)", () => {
    const pts: Point[] = [
      { x: 200, y: 100 },
      { x: 260, y: 160 },
      { x: 200, y: 220 },
      { x: 140, y: 160 },
    ];
    expect(classifyPathGeometry(pts).geometry).toBe("rhombus");
  });

  it("classifica elipse aproximada (muitos pontos em contorno)", () => {
    const pts: Point[] = [];
    const cx = 100;
    const cy = 100;
    const rx = 50;
    const ry = 30;
    for (let i = 0; i < 12; i++) {
      const t = (i / 12) * Math.PI * 2;
      pts.push({ x: cx + rx * Math.cos(t), y: cy + ry * Math.sin(t) });
    }
    expect(classifyPathGeometry(pts).geometry).toBe("ellipse");
  });

  it("classifica linha aberta", () => {
    const pts: Point[] = [
      { x: 140, y: 145 },
      { x: 198, y: 145 },
    ];
    expect(classifyPathGeometry(pts).geometry).toBe("line");
  });

  it("operador PDF re → retângulo", () => {
    const r = classifyPdfRect(40, 120, 100, 50);
    expect(r.geometry).toBe("rectangle");
    expect(r.confidence).toBeGreaterThan(0.9);
  });

  it("path genérico irregular → unknown", () => {
    const pts: Point[] = [
      { x: 0, y: 0 },
      { x: 50, y: 10 },
      { x: 80, y: 60 },
      { x: 10, y: 40 },
      { x: 30, y: 5 },
    ];
    expect(classifyPathGeometry(pts).geometry).toBe("unknown");
  });
});
