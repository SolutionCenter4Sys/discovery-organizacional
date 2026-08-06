import fs from "fs/promises";
import os from "os";
import path from "path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("filesystem-storage", () => {
  let tmpRoot: string;

  beforeEach(async () => {
    tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), "orch-fs-"));
    vi.stubEnv("STORAGE_BACKEND", "filesystem");
    vi.stubEnv("DOCUMENTS_STORAGE_PATH", tmpRoot);
    vi.resetModules();
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    await fs.rm(tmpRoot, { recursive: true, force: true });
  });

  it("ensureStorageRoot cria processes/", async () => {
    const { ensureStorageRoot } = await import("./filesystem-storage");
    await ensureStorageRoot();
    const stat = await fs.stat(path.join(tmpRoot, "processes"));
    expect(stat.isDirectory()).toBe(true);
  });

  it("ensureStorageRoot propaga erro com hint em EACCES no path Docker", async () => {
    vi.stubEnv("DOCUMENTS_STORAGE_PATH", "/data/documents");
    vi.resetModules();
    const { ensureStorageRoot } = await import("./filesystem-storage");
    const mkdirSpy = vi
      .spyOn(fs, "mkdir")
      .mockRejectedValue(Object.assign(new Error("permission denied"), { code: "EACCES" }));
    try {
      await expect(ensureStorageRoot()).rejects.toThrow(/volume Docker/i);
    } finally {
      mkdirSpy.mockRestore();
    }
  });

  it("upload, download e delete round-trip", async () => {
    const {
      fsUploadObject,
      fsDownloadObject,
      fsDeleteObject,
    } = await import("./filesystem-storage");

    const key = "processes/proc-1/abc-doc.txt";
    const buffer = Buffer.from("conteudo teste");

    await fsUploadObject({
      key,
      buffer,
      contentType: "text/plain",
    });

    const read = await fsDownloadObject(key);
    expect(read.toString()).toBe("conteudo teste");

    await fsDeleteObject(key);
    await expect(fsDownloadObject(key)).rejects.toThrow();
  });

  it("rejeita path traversal em file_key", async () => {
    const { fsDownloadObject } = await import("./filesystem-storage");
    await expect(
      fsDownloadObject("processes/../secret.txt")
    ).rejects.toThrow(/inválida/i);
  });
});
