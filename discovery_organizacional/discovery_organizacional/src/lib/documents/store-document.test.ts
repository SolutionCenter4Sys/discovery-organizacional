import { beforeEach, describe, expect, it, vi } from "vitest";

const mockUploadObject = vi.fn();
const mockBuildFileKey = vi.fn();
const mockPoolQuery = vi.fn();

vi.mock("@/lib/storage/object-storage", () => ({
  buildFileKey: (...args: unknown[]) => mockBuildFileKey(...args),
  uploadObject: (...args: unknown[]) => mockUploadObject(...args),
  deleteObject: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/db/pool", () => ({
  pool: { query: (...args: unknown[]) => mockPoolQuery(...args) },
}));

import { storeDocumentWithBinary } from "./store-document";

describe("storeDocumentWithBinary", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockBuildFileKey.mockReturnValue("processes/proc-1/uuid-relatorio.pdf");
    mockUploadObject.mockResolvedValue("processes/proc-1/uuid-relatorio.pdf");
    mockPoolQuery.mockResolvedValue({ rows: [], rowCount: 1 });
  });

  it("chama uploadObject then insertDocument com file_key", async () => {
    const buffer = Buffer.from("conteudo");
    await storeDocumentWithBinary({
      processId: "proc-1",
      fileName: "doc.txt",
      buffer,
      mimeType: "text/plain",
      extractedText: "conteudo",
    });

    expect(mockUploadObject).toHaveBeenCalledWith(
      expect.objectContaining({
        contentType: "text/plain",
        buffer,
      })
    );

    const sql = String(mockPoolQuery.mock.calls[0]?.[0] ?? "");
    const params = mockPoolQuery.mock.calls[0]?.[1] as unknown[];
    expect(sql).toContain("file_key");
    expect(params).toContain("processes/proc-1/uuid-relatorio.pdf");
    expect(params).toContain(buffer.length);
    expect(params).toContain("text/plain");
  });

  // Verificação E2E com MinIO real é opcional via docker compose up minio
  it("upload PDF mock confirma file_key e metadados persistidos", async () => {
    const pdfBuffer = Buffer.from("%PDF-1.4 minimal");
    mockBuildFileKey.mockReturnValue("processes/proc-99/uuid-relatorio.pdf");

    await storeDocumentWithBinary({
      processId: "proc-99",
      fileName: "relatorio.pdf",
      buffer: pdfBuffer,
      mimeType: "application/pdf",
      extractedText: "texto extraído",
    });

    expect(mockUploadObject).toHaveBeenCalledWith(
      expect.objectContaining({
        contentType: "application/pdf",
        buffer: pdfBuffer,
      })
    );

    const params = mockPoolQuery.mock.calls[0]?.[1] as unknown[];
    expect(params).toContain("processes/proc-99/uuid-relatorio.pdf");
    expect(params).toContain(pdfBuffer.length);
    expect(params).toContain("application/pdf");
    expect(String(mockPoolQuery.mock.calls[0]?.[0])).toMatch(/file_key/);
  });
});
