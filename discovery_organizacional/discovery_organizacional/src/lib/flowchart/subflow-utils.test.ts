import { describe, expect, it } from "vitest";
import type { ReactFlowEdge, ReactFlowNode } from "@/types/flowchart";
import {
  assignParentAtPoint,
  clearParent,
  cloneSubflowSubtree,
  collectDescendantIds,
  findSubflowParentAt,
  isSubflowChildEligible,
  sortNodesParentsFirst,
  syncSubflowMembership,
} from "./subflow-utils";

function node(
  id: string,
  type: ReactFlowNode["type"],
  x: number,
  y: number,
  extra?: Partial<ReactFlowNode>
): ReactFlowNode {
  return {
    id,
    type,
    position: { x, y },
    data: { label: id, source: "human" },
    ...extra,
  };
}

describe("subflow-utils", () => {
  it("coloca pai antes dos filhos", () => {
    const child = node("c", "action", 50, 50, {
      parentId: "p",
      parentNode: "p",
    });
    const parent = node("p", "subprocess", 0, 0, { width: 420, height: 300 });
    const sorted = sortNodesParentsFirst([child, parent]);
    expect(sorted.findIndex((n) => n.id === "p")).toBeLessThan(
      sorted.findIndex((n) => n.id === "c")
    );
  });

  it("detecta subprocesso sob o ponto", () => {
    const subprocess = node("sp", "subprocess", 100, 100, {
      width: 420,
      height: 300,
    });
    const nodes = [subprocess];
    expect(findSubflowParentAt({ x: 120, y: 140 }, nodes, "drag")).toEqual(
      subprocess
    );
    expect(findSubflowParentAt({ x: 9999, y: 9999 }, nodes, "drag")).toBeNull();
    expect(findSubflowParentAt({ x: 120, y: 140 }, nodes, "sp")).toBeNull();
  });

  it("define parentId e posição relativa sem extent", () => {
    const child = node("c", "action", 0, 0);
    const parent = node("p", "subprocess", 100, 100);
    const result = assignParentAtPoint(child, parent, { x: 160, y: 180 });
    expect(result.parentId).toBe("p");
    expect(result.extent).toBeUndefined();
    expect(result.position).toEqual({ x: 60, y: 80 });
  });

  it("isSubflowChildEligible rejeita lane e subprocesso", () => {
    expect(isSubflowChildEligible(node("a", "action", 0, 0))).toBe(true);
    expect(isSubflowChildEligible(node("d", "decision", 0, 0))).toBe(true);
    expect(isSubflowChildEligible(node("l", "lane", 0, 0))).toBe(false);
    expect(isSubflowChildEligible(node("s", "subprocess", 0, 0))).toBe(false);
  });

  it("syncSubflowMembership agrupa cards sob o box e solta os que saíram", () => {
    const sp = node("sp", "subprocess", 0, 0, { width: 400, height: 300 });
    const inside = node("in", "action", 100, 100);
    const outside = node("out", "action", 50, 50, {
      parentId: "sp",
      parentNode: "sp",
      // posição relativa: abs = 50+0 = 50 — ainda dentro; usamos filho longe
    });
    const farChild = node("far", "action", 900, 900, {
      parentId: "sp",
      parentNode: "sp",
    });
    const lane = node("lane-1", "lane", 50, 50);

    const { nodes: synced, changed } = syncSubflowMembership(
      [sp, inside, outside, farChild, lane],
      "sp"
    );
    expect(changed).toBe(true);
    expect(synced.find((n) => n.id === "in")?.parentId).toBe("sp");
    expect(synced.find((n) => n.id === "far")?.parentId).toBeUndefined();
    expect(synced.find((n) => n.id === "lane-1")?.parentId).toBeUndefined();
  });

  it("clearParent reverte para posição absoluta", () => {
    const parent = node("p", "subprocess", 100, 100);
    const child = node("c", "action", 0, 0);
    const assigned = assignParentAtPoint(child, parent, { x: 160, y: 180 });
    const cleared = clearParent(assigned, parent.position);
    expect(cleared.parentId).toBeUndefined();
    expect(cleared.position).toEqual({ x: 160, y: 180 });
  });

  it("collectDescendantIds recursivo", () => {
    const nodes = [
      node("p", "subprocess", 0, 0),
      node("c", "action", 10, 10, { parentId: "p" }),
      node("g", "action", 20, 20, { parentId: "c" }),
    ];
    const ids = collectDescendantIds("p", nodes).sort();
    expect(ids).toEqual(["c", "g"]);
  });

  it("cloneSubflowSubtree remapeia ids de árvore e edges internas", () => {
    const nodes = [
      node("root", "subprocess", 0, 0, { width: 420, height: 300 }),
      node("child", "action", 40, 40, { parentId: "root" }),
      node("ext", "action", 500, 0),
    ];
    const edges: ReactFlowEdge[] = [
      {
        id: "e-int",
        source: "root",
        target: "child",
        type: "smoothstep",
        data: { source: "human", kind: "default" },
      },
      {
        id: "e-ext",
        source: "child",
        target: "ext",
        type: "smoothstep",
        data: { source: "human", kind: "default" },
      },
    ];
    const { nodes: clonedNodes, edges: clonedEdges } = cloneSubflowSubtree(
      "root",
      nodes,
      edges,
      (oldId) => `new-${oldId}`
    );
    expect(clonedNodes.map((n) => n.id)).toEqual(["new-root", "new-child"]);
    expect(clonedNodes[0]!.parentId).toBeUndefined();
    expect(clonedNodes[1]!.parentId).toBe("new-root");
    expect(clonedEdges).toHaveLength(1);
    expect(clonedEdges[0]!.source).toBe("new-root");
    expect(clonedEdges[0]!.target).toBe("new-child");
  });
});
