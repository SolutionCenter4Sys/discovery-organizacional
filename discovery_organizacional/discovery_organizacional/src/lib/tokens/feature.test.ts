import { afterEach, describe, expect, it, vi } from "vitest";

describe("isTokensModuleEnabled", () => {
  const prev = process.env.TOKENS_MODULE_ENABLED;
  const prevPub = process.env.NEXT_PUBLIC_TOKENS_MODULE_ENABLED;

  afterEach(() => {
    if (prev === undefined) delete process.env.TOKENS_MODULE_ENABLED;
    else process.env.TOKENS_MODULE_ENABLED = prev;
    if (prevPub === undefined) delete process.env.NEXT_PUBLIC_TOKENS_MODULE_ENABLED;
    else process.env.NEXT_PUBLIC_TOKENS_MODULE_ENABLED = prevPub;
    vi.resetModules();
  });

  it("default false sem env", async () => {
    delete process.env.TOKENS_MODULE_ENABLED;
    delete process.env.NEXT_PUBLIC_TOKENS_MODULE_ENABLED;
    vi.resetModules();
    const { isTokensModuleEnabled } = await import("./feature");
    expect(isTokensModuleEnabled()).toBe(false);
  });

  it("true quando TOKENS_MODULE_ENABLED=true", async () => {
    process.env.TOKENS_MODULE_ENABLED = "true";
    delete process.env.NEXT_PUBLIC_TOKENS_MODULE_ENABLED;
    vi.resetModules();
    const { isTokensModuleEnabled } = await import("./feature");
    expect(isTokensModuleEnabled()).toBe(true);
  });

  it("assertTokensModuleEnabled lança 404 semântico quando OFF", async () => {
    delete process.env.TOKENS_MODULE_ENABLED;
    delete process.env.NEXT_PUBLIC_TOKENS_MODULE_ENABLED;
    vi.resetModules();
    const { assertTokensModuleEnabled, TokensModuleDisabledError } =
      await import("./feature");
    expect(() => assertTokensModuleEnabled()).toThrow(TokensModuleDisabledError);
  });
});
