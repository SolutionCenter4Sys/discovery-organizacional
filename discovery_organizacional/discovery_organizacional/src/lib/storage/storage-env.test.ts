import { afterEach, describe, expect, it, vi } from "vitest";

describe("storage-env", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("default backend é filesystem", async () => {
    vi.stubEnv("STORAGE_BACKEND", "");
    vi.resetModules();
    const { getStorageBackend } = await import("./storage-env");
    expect(getStorageBackend()).toBe("filesystem");
  });

  it("DOCUMENTS_STORAGE_PATH customizado", async () => {
    vi.stubEnv("DOCUMENTS_STORAGE_PATH", "C:/tmp/orch-docs");
    vi.resetModules();
    const { getDocumentsStoragePath } = await import("./storage-env");
    expect(getDocumentsStoragePath()).toMatch(/orch-docs$/);
  });
});
