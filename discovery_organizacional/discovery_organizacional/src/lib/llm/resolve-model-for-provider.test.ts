import { describe, expect, it, vi } from "vitest";
import { resolveModelForProvider } from "./resolve-model-for-provider";

describe("resolveModelForProvider", () => {
  it("usa default Anthropic quando env tem modelo OpenAI", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(
      resolveModelForProvider("anthropic", "gpt-4o", {
        anthropic: "claude-sonnet-4-6",
        openai: "gpt-4o",
      })
    ).toBe("claude-sonnet-4-6");
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it("aceita modelo compatível com o provider", () => {
    expect(
      resolveModelForProvider("anthropic", "claude-opus-4-6", {
        anthropic: "claude-sonnet-4-6",
        openai: "gpt-4o",
      })
    ).toBe("claude-opus-4-6");
  });
});
