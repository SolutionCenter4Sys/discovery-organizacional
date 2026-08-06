import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockExtractPdfText = vi.fn();
const mockMammothExtractRawText = vi.fn();

vi.mock("mammoth", () => ({
  default: {
    extractRawText: (...args: unknown[]) => mockMammothExtractRawText(...args),
  },
}));

vi.mock("@/lib/pdf-extract", () => ({
  extractPdfText: (...args: unknown[]) => mockExtractPdfText(...args),
}));

import {
  extractTextFromBuffer,
  isSupportedMime,
  type SupportedMime,
} from "./extract-text";

const fixturesDir = join(__dirname, "__fixtures__");

describe("isSupportedMime", () => {
  it("retorna true para os quatro MIME suportados", () => {
    const mimes: SupportedMime[] = [
      "application/pdf",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "text/plain",
      "text/vtt",
    ];
    for (const mime of mimes) {
      expect(isSupportedMime(mime)).toBe(true);
    }
  });

  it("retorna false para MIME desconhecido", () => {
    expect(isSupportedMime("image/png")).toBe(false);
  });
});

describe("extractTextFromBuffer", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("extrai TXT como UTF-8 plain", async () => {
    const buffer = readFileSync(join(fixturesDir, "sample.txt"));
    const result = await extractTextFromBuffer({
      buffer,
      mimeType: "text/plain",
      fileName: "sample.txt",
    });
    expect(result.ok).toBe(true);
    expect(result.text).toBe("Processo de conciliação fiscal.");
  });

  it("extrai VTT sem linhas contendo -->", async () => {
    const buffer = readFileSync(join(fixturesDir, "sample.vtt"));
    const result = await extractTextFromBuffer({
      buffer,
      mimeType: "text/vtt",
      fileName: "sample.vtt",
    });
    expect(result.ok).toBe(true);
    expect(result.text).not.toContain("-->");
    expect(result.text).not.toContain("WEBVTT");
    expect(result.text).toContain("login");
    expect(result.text).toContain("Novo Pedido");
  });

  it("normaliza VTT do Teams sem tags <v> nem entidades HTML", async () => {
    const buffer = readFileSync(
      join(fixturesDir, "teams-gravacao-discovery.vtt")
    );
    const result = await extractTextFromBuffer({
      buffer,
      mimeType: "text/vtt",
      fileName: "teams-gravacao-discovery.vtt",
    });
    expect(result.ok).toBe(true);
    expect(result.text).not.toContain("<v ");
    expect(result.text).not.toContain("&#231;");
    expect(result.text).toContain("Monica");
    expect(result.text).toContain("gravação");
  });

  it("extrai DOCX via mammoth mock sem lixo PK", async () => {
    mockMammothExtractRawText.mockResolvedValue({
      value: "Parágrafo do documento Word",
      messages: [],
    });

    const result = await extractTextFromBuffer({
      buffer: Buffer.from("fake-docx-bytes"),
      mimeType:
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      fileName: "doc.docx",
    });

    expect(result.ok).toBe(true);
    expect(result.text).toBe("Parágrafo do documento Word");
    expect(result.text).not.toContain("PK");
  });

  it("delega PDF para extractPdfText mock", async () => {
    mockExtractPdfText.mockResolvedValue({
      text: "Texto do PDF",
      ok: true,
    });

    const result = await extractTextFromBuffer({
      buffer: Buffer.from("%PDF"),
      mimeType: "application/pdf",
      fileName: "doc.pdf",
    });

    expect(mockExtractPdfText).toHaveBeenCalled();
    expect(result.text).toBe("Texto do PDF");
    expect(result.ok).toBe(true);
  });

  it("MIME desconhecido retorna ok:false", async () => {
    const result = await extractTextFromBuffer({
      buffer: Buffer.from("x"),
      mimeType: "image/png" as SupportedMime,
      fileName: "x.png",
    });
    expect(result.ok).toBe(false);
    expect(result.error).toBeTruthy();
  });
});

describe("EXTR-03 delegação real", () => {
  it(
    "PDF inválido mínimo retorna ok:false sem throw",
    async () => {
      mockExtractPdfText.mockResolvedValue({
        ok: false,
        text: "",
        error: "PDF inválido ou corrompido",
      });

      const result = await extractTextFromBuffer({
        buffer: Buffer.from("%PDF-1.4\n"),
        mimeType: "application/pdf",
        fileName: "invalid.pdf",
      });

      expect(result.ok).toBe(false);
    },
    10_000
  );
});
