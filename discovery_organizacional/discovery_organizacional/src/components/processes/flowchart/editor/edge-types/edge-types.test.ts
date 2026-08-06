import { describe, expect, it, vi } from "vitest";

vi.mock("./editable-edge", () => ({
  EditableEdge: () => null,
}));

import { EDGE_TYPES, REGISTERED_EDGE_TYPES } from "./index";

describe("EDGE_TYPES registry (EDGE-02)", () => {
  it("REGISTERED_EDGE_TYPES alinha chaves de EDGE_TYPES", () => {
    const fromRegistry = [...REGISTERED_EDGE_TYPES].sort();
    const fromMap = Object.keys(EDGE_TYPES).sort();
    expect(fromRegistry).toEqual(fromMap);
  });

  it("registra pelo menos 4 tipos de edge", () => {
    expect(REGISTERED_EDGE_TYPES.length).toBeGreaterThanOrEqual(4);
  });
});
