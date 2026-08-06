import { describe, expect, it } from "vitest";
import { rejectHallucinatedId } from "./classify-request";

describe("rejectHallucinatedId", () => {
  it("aceita id da shortlist", () => {
    const allowed = new Set([
      "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
    ]);
    expect(
      rejectHallucinatedId("aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee", allowed)
    ).toBe(false);
  });

  it("rejeita id fora da shortlist (anti-hallucination)", () => {
    const allowed = new Set([
      "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
    ]);
    expect(
      rejectHallucinatedId("11111111-2222-4333-8444-555555555555", allowed)
    ).toBe(true);
  });

  it("null não é alucinação", () => {
    expect(rejectHallucinatedId(null, new Set(["a"]))).toBe(false);
  });
});
