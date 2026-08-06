import { describe, expect, it } from "vitest";
import { normalizeConnectionHandle } from "./normalize-connection-handle";
import { handlesForProximitySide } from "./proximity-connect";

describe("normalizeConnectionHandle", () => {
  it("converte handles legados por lado", () => {
    expect(normalizeConnectionHandle("right", "source")).toBe("right-s");
    expect(normalizeConnectionHandle("right", "target")).toBe("right-t");
    expect(normalizeConnectionHandle("left", "source")).toBe("left-s");
    expect(normalizeConnectionHandle("top-t", "target")).toBe("top-t");
  });

  it("preserva null/undefined", () => {
    expect(normalizeConnectionHandle(null, "source")).toBe(null);
    expect(normalizeConnectionHandle(undefined, "target")).toBe(undefined);
  });
});

describe("handlesForProximitySide", () => {
  it("usa IDs source/target com sufixo -s/-t", () => {
    expect(handlesForProximitySide("right")).toEqual({
      sourceHandle: "left-s",
      targetHandle: "right-t",
    });
    expect(handlesForProximitySide("left")).toEqual({
      sourceHandle: "right-s",
      targetHandle: "left-t",
    });
  });
});
