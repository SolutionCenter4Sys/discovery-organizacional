import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  findClosestNode,
  PROXIMITY_THRESHOLD_PX,
} from "@/lib/flowchart/proximity-connect";

const __dirname = dirname(fileURLToPath(import.meta.url));

const baseNodes = [
  {
    id: "a",
    type: "action",
    position: { x: 0, y: 0 },
    width: 100,
    height: 60,
  },
  {
    id: "b",
    type: "action",
    position: { x: 200, y: 0 },
    width: 100,
    height: 60,
  },
  {
    id: "lane-1",
    type: "lane",
    position: { x: 0, y: 200 },
    width: 400,
    height: 120,
  },
];

describe("findClosestNode", () => {
  it("retorna null quando distância > threshold", () => {
    const result = findClosestNode(baseNodes, "a", { x: 500, y: 500 });
    expect(result).toBeNull();
  });

  it("retorna target quando dentro do threshold (20px)", () => {
    const result = findClosestNode(baseNodes, "a", { x: 195, y: 30 }, 40);
    expect(result).not.toBeNull();
    expect(result?.nodeId).toBe("b");
    expect(result!.distance).toBeLessThanOrEqual(40);
  });

  it("exclui o próprio nó arrastado", () => {
    const result = findClosestNode(baseNodes, "a", { x: 50, y: 30 });
    expect(result?.nodeId).not.toBe("a");
  });

  it("exclui nós tipo lane", () => {
    const result = findClosestNode(baseNodes, "a", { x: 50, y: 250 });
    expect(result?.nodeId).not.toBe("lane-1");
  });

  it("PROXIMITY_THRESHOLD_PX é 40", () => {
    expect(PROXIMITY_THRESHOLD_PX).toBe(40);
  });
});

describe("CONN-03 policy guards removed", () => {
  it("use-proximity-connect não contém edgePairExists nem guard source===target", () => {
    const source = readFileSync(
      join(__dirname, "use-proximity-connect.ts"),
      "utf8"
    );
    expect(source).not.toContain("edgePairExists");
    expect(source).not.toMatch(/sourceId\s*===\s*target\.nodeId/);
  });

  it("canvas.tsx usa appendHumanEdge e não eds.some para duplicata", () => {
    const canvasPath = join(
      __dirname,
      "../components/processes/flowchart/editor/canvas.tsx"
    );
    const source = readFileSync(canvasPath, "utf8");
    expect(source).toContain("appendHumanEdge");
    expect(source).not.toMatch(/eds\.some/);
  });
});
