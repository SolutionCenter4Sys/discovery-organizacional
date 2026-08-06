import { describe, expect, it } from "vitest";
import { normalizeLabel } from "./normalize-label";

describe("normalizeLabel", () => {
  it("trim, lowercase e colapsa whitespace", () => {
    expect(normalizeLabel("  Foo   Bar  ")).toBe("foo bar");
  });

  it("preserva acentos (sem strip)", () => {
    expect(normalizeLabel("AÇÃO")).toBe("ação");
  });
});
