import { describe, expect, it } from "vitest";
import {
  buildBezierPathWithControls,
  buildCatmullRomPath,
  buildStepPathWithWaypoints,
  computeDefaultControlPoints,
  type EdgeEndpoints,
} from "./edge-paths";

const endpoints: EdgeEndpoints = {
  sourceX: 0,
  sourceY: 0,
  targetX: 300,
  targetY: 100,
};

describe("edge-paths", () => {
  it("bezier com CP default produz path contendo C", () => {
    const cps = computeDefaultControlPoints(endpoints, "bezier");
    const [pathD] = buildBezierPathWithControls(
      endpoints,
      cps as [typeof cps[0], typeof cps[1]]
    );
    expect(pathD).toMatch(/^M /);
    expect(pathD).toContain("C");
  });

  it("bezier com CP customizado difere do default", () => {
    const custom: [{ x: number; y: number }, { x: number; y: number }] = [
      { x: 100, y: 0 },
      { x: 200, y: 100 },
    ];
    const [defaultPath] = buildBezierPathWithControls(
      endpoints,
      computeDefaultControlPoints(endpoints, "bezier") as [
        { x: number; y: number },
        { x: number; y: number },
      ]
    );
    const [customPath] = buildBezierPathWithControls(endpoints, custom);
    expect(customPath).not.toBe(defaultPath);
  });

  it("step com 1 waypoint produz múltiplos segmentos", () => {
    const waypoints = computeDefaultControlPoints(endpoints, "step");
    const [pathD] = buildStepPathWithWaypoints(endpoints, waypoints);
    expect(pathD).toMatch(/[LH]/);
  });

  it("catmullrom com 4 pontos retorna path não-vazio começando com M", () => {
    const points = [
      { x: 0, y: 0 },
      { x: 100, y: 50 },
      { x: 200, y: 0 },
      { x: 300, y: 100 },
    ];
    const [pathD] = buildCatmullRomPath(points);
    expect(pathD.length).toBeGreaterThan(0);
    expect(pathD.startsWith("M")).toBe(true);
  });

  it("computeDefaultControlPoints bezier retorna 2 pontos", () => {
    expect(computeDefaultControlPoints(endpoints, "bezier")).toHaveLength(2);
  });

  it("computeDefaultControlPoints step retorna 1 ponto", () => {
    expect(computeDefaultControlPoints(endpoints, "step")).toHaveLength(1);
  });
});
