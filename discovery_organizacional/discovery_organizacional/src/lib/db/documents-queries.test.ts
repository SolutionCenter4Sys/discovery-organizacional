import { beforeEach, describe, expect, it, vi } from "vitest";

const queryMock = vi.fn();

vi.mock("./pool", () => ({
  pool: { query: (...args: unknown[]) => queryMock(...args) },
}));

import {
  findExactDuplicateDocument,
  getProcessDocumentById,
  getProcessDocumentForReanalyze,
  listProcessDocumentsLibrary,
} from "./documents-queries";

describe("documents-queries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("listProcessDocumentsLibrary mapeia has_extracted_text e can_download", async () => {
    queryMock.mockResolvedValue({
      rows: [
        {
          id: "doc-1",
          file_name: "manual.pdf",
          uploaded_at: "2026-06-01T10:00:00.000Z",
          mime_type: "application/pdf",
          file_size: 1024,
          extracted_text: " texto ",
          file_key: "processes/p1/uuid-manual.pdf",
        },
        {
          id: "doc-2",
          file_name: "scan.png",
          uploaded_at: "2026-06-02T10:00:00.000Z",
          mime_type: "image/png",
          file_size: null,
          extracted_text: "",
          file_key: null,
        },
      ],
    });

    const items = await listProcessDocumentsLibrary("proc-1");

    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({
      file_name: "manual.pdf",
      has_extracted_text: true,
      can_download: true,
      file_key: "processes/p1/uuid-manual.pdf",
    });
    expect(items[1]).toMatchObject({
      file_name: "scan.png",
      has_extracted_text: false,
      can_download: false,
      file_key: null,
    });
    expect(queryMock).toHaveBeenCalledWith(
      expect.stringContaining("ORDER BY uploaded_at ASC"),
      ["proc-1"]
    );
  });

  it("getProcessDocumentById retorna null quando doc não pertence ao processo", async () => {
    queryMock.mockResolvedValue({ rows: [] });

    const doc = await getProcessDocumentById("proc-1", "doc-other");

    expect(doc).toBeNull();
    expect(queryMock).toHaveBeenCalledWith(
      expect.stringContaining("process_id = $1 AND id = $2"),
      ["proc-1", "doc-other"]
    );
  });

  it("getProcessDocumentById retorna item quando encontrado", async () => {
    queryMock.mockResolvedValue({
      rows: [
        {
          id: "doc-1",
          file_name: "sop.docx",
          uploaded_at: "2026-06-01T10:00:00.000Z",
          mime_type:
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          file_size: 2048,
          extracted_text: "conteúdo",
          file_key: "key-1",
        },
      ],
    });

    const doc = await getProcessDocumentById("proc-1", "doc-1");

    expect(doc?.file_name).toBe("sop.docx");
    expect(doc?.has_extracted_text).toBe(true);
    expect(doc?.can_download).toBe(true);
  });

  it("getProcessDocumentForReanalyze retorna null sem texto", async () => {
    queryMock.mockResolvedValue({
      rows: [
        {
          id: "doc-1",
          file_name: "vazio.pdf",
          extracted_text: "  ",
          mime_type: "application/pdf",
        },
      ],
    });

    const doc = await getProcessDocumentForReanalyze("proc-1", "doc-1");
    expect(doc).toBeNull();
  });

  it("findExactDuplicateDocument encontra nome e tamanho iguais", async () => {
    queryMock.mockResolvedValue({
      rows: [
        {
          id: "doc-1",
          file_name: "sop.pdf",
          uploaded_at: "2026-06-01T10:00:00.000Z",
          mime_type: "application/pdf",
          file_size: 4096,
          extracted_text: "x",
          file_key: "key",
        },
      ],
    });

    const dup = await findExactDuplicateDocument("proc-1", "sop.pdf", 4096);
    expect(dup?.file_name).toBe("sop.pdf");
    expect(dup?.file_size).toBe(4096);
  });
});
