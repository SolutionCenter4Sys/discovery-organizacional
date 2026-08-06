import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockUploadObject = vi.fn();
const mockBuildFileKey = vi.fn();
const mockPoolQuery = vi.fn();

vi.mock("@/lib/storage/object-storage", () => ({
  buildFileKey: (...args: unknown[]) => mockBuildFileKey(...args),
  uploadObject: (...args: unknown[]) => mockUploadObject(...args),
  deleteObject: vi.fn(),
}));

vi.mock("@/lib/db/pool", () => ({
  pool: { query: (...args: unknown[]) => mockPoolQuery(...args) },
}));

import { storeDocumentFromBuffer } from "./store-document-from-buffer";

const fixturesDir = join(__dirname, "__fixtures__");

describe("storeDocumentFromBuffer", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockBuildFileKey.mockReturnValue("processes/proc-1/uuid-sample.txt");
    mockUploadObject.mockResolvedValue("processes/proc-1/uuid-sample.txt");
    mockPoolQuery.mockResolvedValue({ rows: [], rowCount: 1 });
  });

  it("TXT: extractedText chega ao insertDocument", async () => {
    const buffer = readFileSync(join(fixturesDir, "sample.txt"));
    const result = await storeDocumentFromBuffer({
      processId: "proc-1",
      fileName: "sample.txt",
      buffer,
      mimeType: "text/plain",
    });

    expect(result.extractedText).toBe("Processo de conciliação fiscal.");
    expect(result.fileKey).toMatch(/^processes\/proc-1\/.+-sample\.txt$/);

    const sql = String(mockPoolQuery.mock.calls[0]?.[0] ?? "");
    const params = mockPoolQuery.mock.calls[0]?.[1] as unknown[];
    expect(sql).toContain("extracted_text");
    expect(sql).toContain("file_key");
    expect(params).toContain("Processo de conciliação fiscal.");
    expect(params).toContain("text/plain");
  });

  it("VTT: extract real + store com mocks S3/DB", async () => {
    const buffer = readFileSync(join(fixturesDir, "sample.vtt"));
    mockBuildFileKey.mockReturnValue("processes/proc-2/uuid-sample.vtt");

    const result = await storeDocumentFromBuffer({
      processId: "proc-2",
      fileName: "sample.vtt",
      buffer,
      mimeType: "text/vtt",
    });

    expect(result.extractedText).toContain("login");
    expect(mockUploadObject).toHaveBeenCalled();
    const params = mockPoolQuery.mock.calls[0]?.[1] as unknown[];
    expect(params).toContain("text/vtt");
  });

  it("lança Error quando extração falha sem chamar upload", async () => {
    await expect(
      storeDocumentFromBuffer({
        processId: "proc-1",
        fileName: "empty.txt",
        buffer: Buffer.from("   "),
        mimeType: "text/plain",
      })
    ).rejects.toThrow(/extrair|texto/i);

    expect(mockUploadObject).not.toHaveBeenCalled();
  });
});

describe("integração TXT end-to-end (EXTR-04 + STOR-01)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockBuildFileKey.mockReturnValue("processes/proc-e2e/uuid-sample.txt");
    mockUploadObject.mockResolvedValue("processes/proc-e2e/uuid-sample.txt");
    mockPoolQuery.mockResolvedValue({ rows: [], rowCount: 1 });
  });

  it("extract → upload → insert com extracted_text e file_key", async () => {
    const expectedText = "Processo de conciliação fiscal.";
    const buffer = Buffer.from(expectedText, "utf8");

    await storeDocumentFromBuffer({
      processId: "proc-e2e",
      fileName: "sample.txt",
      buffer,
      mimeType: "text/plain",
    });

    expect(mockUploadObject).toHaveBeenCalledWith(
      expect.objectContaining({
        buffer,
        contentType: "text/plain",
      })
    );

    const sql = String(mockPoolQuery.mock.calls[0]?.[0] ?? "");
    const params = mockPoolQuery.mock.calls[0]?.[1] as unknown[];
    expect(sql).toMatch(/extracted_text/);
    expect(sql).toMatch(/file_key/);
    expect(sql).toMatch(/file_size/);
    expect(sql).toMatch(/mime_type/);
    expect(params).toContain(expectedText);
    expect(params).toContain("processes/proc-e2e/uuid-sample.txt");
    expect(params).toContain(buffer.length);
    expect(params).toContain("text/plain");
  });
});
