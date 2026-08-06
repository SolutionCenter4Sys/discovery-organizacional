import { describe, expect, it } from "vitest";
import { canEditNodeLabel } from "./flow-edit-guard";

describe("canEditNodeLabel", () => {
  it("returns true for single selected node", () => {
    expect(canEditNodeLabel(1, true)).toBe(true);
  });

  it("returns false when two nodes are selected", () => {
    expect(canEditNodeLabel(2, true)).toBe(false);
  });

  it("returns false when node is not selected", () => {
    expect(canEditNodeLabel(1, false)).toBe(false);
  });

  it("returns false when nothing is selected", () => {
    expect(canEditNodeLabel(0, false)).toBe(false);
  });
});
