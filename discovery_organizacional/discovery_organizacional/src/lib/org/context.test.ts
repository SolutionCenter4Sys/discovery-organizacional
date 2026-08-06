import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getOrganizationId,
  resetOrganizationIdCacheForTests,
} from "./context";

describe("getOrganizationId", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    resetOrganizationIdCacheForTests();
  });

  it("throws when ORG_ID is unset", () => {
    vi.stubEnv("ORG_ID", "");
    expect(() => getOrganizationId()).toThrow(/ORG_ID/);
  });

  it("returns trimmed ORG_ID when set", () => {
    const id = "a1b2c3d4-e5f6-7890-abcd-ef1234567890";
    vi.stubEnv("ORG_ID", `  ${id}  `);
    expect(getOrganizationId()).toBe(id);
  });

  it("caches value on second call", () => {
    vi.stubEnv("ORG_ID", "a1b2c3d4-e5f6-7890-abcd-ef1234567890");
    const first = getOrganizationId();
    vi.stubEnv("ORG_ID", "other-uuid-should-not-apply");
    expect(getOrganizationId()).toBe(first);
  });
});
