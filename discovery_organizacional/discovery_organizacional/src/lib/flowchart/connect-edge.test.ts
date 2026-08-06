import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";

vi.mock("@xyflow/react", () => ({
  MarkerType: {
    Arrow: "arrow",
    ArrowClosed: "arrowclosed",
  },
}));

import { appendHumanEdge } from "./connect-edge";
import type { ReactFlowEdge } from "@/types/flowchart";

describe("appendHumanEdge", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-24T12:00:00.000Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("adiciona edge com id e tipo smoothstep para par novo", () => {
    const result = appendHumanEdge([], {
      source: "a",
      target: "b",
    });

    expect(result).toHaveLength(1);
    expect(result[0]?.id).toMatch(/^e-a-b-\d+-[a-z0-9]+$/);
    expect(result[0]?.type).toBe("smoothstep");
    expect(result[0]?.data.source).toBe("human");
    expect(result[0]?.data.kind).toBe("default");
  });

  it("permite múltiplas edges no mesmo par source→target com ids distintos", () => {
    const first = appendHumanEdge([], { source: "a", target: "b" });
    vi.advanceTimersByTime(1);
    const second = appendHumanEdge(first, { source: "a", target: "b" });

    expect(second).toHaveLength(2);
    expect(second[0]?.id).not.toBe(second[1]?.id);
  });

  it("permite self-loop (source=target)", () => {
    const result = appendHumanEdge([], { source: "n1", target: "n1" });

    expect(result).toHaveLength(1);
    expect(result[0]?.source).toBe("n1");
    expect(result[0]?.target).toBe("n1");
  });

  it("preserva sourceHandle e targetHandle quando presentes", () => {
    const result = appendHumanEdge([] as ReactFlowEdge[], {
      source: "a",
      target: "b",
      sourceHandle: "right-out",
      targetHandle: "left-in",
    });

    expect(result[0]?.sourceHandle).toBe("right-out");
    expect(result[0]?.targetHandle).toBe("left-in");
  });
});
