import { describe, expect, it } from "vitest";
import { LengthFinishReasonError } from "openai/error";

describe("LengthFinishReasonError import", () => {
  it("exporta classe utilizável com instanceof", () => {
    expect(typeof LengthFinishReasonError).toBe("function");
    const err = new LengthFinishReasonError();
    expect(err instanceof LengthFinishReasonError).toBe(true);
  });
});
