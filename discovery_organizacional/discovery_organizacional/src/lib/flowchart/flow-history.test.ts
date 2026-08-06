import { describe, expect, it } from "vitest";
import {
  canRedo,
  canUndo,
  pushSnapshot,
  redo,
  undo,
  type FlowSnapshot,
} from "./flow-history";

function snap(label: string): FlowSnapshot {
  return {
    nodes: [{ id: label, position: { x: 0, y: 0 } }],
    edges: [],
  };
}

describe("flow-history", () => {
  it("pushSnapshot respeita max=50 (slice últimos)", () => {
    let past: FlowSnapshot[] = [];
    for (let i = 0; i < 55; i++) {
      past = pushSnapshot(past, snap(`s${i}`), 50);
    }
    expect(past).toHaveLength(50);
    expect(past[0].nodes[0].id).toBe("s5");
    expect(past[49].nodes[0].id).toBe("s54");
  });

  it("undo com past vazio retorna current null", () => {
    const current = snap("current");
    const result = undo([], [], current);
    expect(result.current).toBeNull();
    expect(result.past).toEqual([]);
    expect(result.future).toEqual([]);
  });

  it("undo/redo roundtrip restaura estados", () => {
    const s0 = snap("s0");
    const s1 = snap("s1");
    const s2 = snap("s2");
    let past = pushSnapshot([], s0);
    past = pushSnapshot(past, s1);

    const u1 = undo(past, [], s2);
    expect(u1.current).toEqual(s1);
    expect(u1.future[0]).toEqual(s2);

    const u2 = undo(u1.past, u1.future, s1);
    expect(u2.current).toEqual(s0);

    const r1 = redo(u2.past, u2.future, s0);
    expect(r1.current).toEqual(s1);
    expect(r1.future).toHaveLength(1);
    expect(r1.future[0]).toEqual(s2);
  });

  it("canUndo e canRedo refletem pilhas", () => {
    expect(canUndo([])).toBe(false);
    expect(canRedo([])).toBe(false);
    expect(canUndo([snap("a")])).toBe(true);
    expect(canRedo([snap("b")])).toBe(true);
  });
});
