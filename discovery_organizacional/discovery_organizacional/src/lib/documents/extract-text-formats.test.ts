import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  extractTextFromBuffer,
  type SupportedMime,
} from "./extract-text";
import { resolveSupportedMime } from "./resolve-supported-mime";

const mockExtractPdfText = vi.fn();

vi.mock("@/lib/pdf-extract", () => ({
  extractPdfText: (...args: unknown[]) => mockExtractPdfText(...args),
}));

const fixturesDir = join(__dirname, "__fixtures__");

describe("extração real por formato (fixtures)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("TXT — sample.txt", async () => {
    const buffer = readFileSync(join(fixturesDir, "sample.txt"));
    const result = await extractTextFromBuffer({
      buffer,
      mimeType: "text/plain",
      fileName: "sample.txt",
    });
    expect(result.ok).toBe(true);
    expect(result.text).toContain("conciliação");
  });

  it("VTT simples — sample.vtt", async () => {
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
  });

  it("VTT Teams — teams-gravacao-discovery.vtt", async () => {
    const buffer = readFileSync(
      join(fixturesDir, "teams-gravacao-discovery.vtt")
    );
    const mimeType = resolveSupportedMime({
      type: "text/vtt; charset=utf-8",
      name: "Gravação para Discovery.vtt",
    });
    expect(mimeType).toBe("text/vtt");

    const result = await extractTextFromBuffer({
      buffer,
      mimeType: mimeType as SupportedMime,
      fileName: "Gravação para Discovery.vtt",
    });

    expect(result.ok).toBe(true);
    expect(result.text).not.toContain("<v ");
    expect(result.text).not.toContain("</v>");
    expect(result.text).not.toContain("&#231;");
    expect(result.text).toContain("gravação");
    expect(result.text).toContain("Discovery");
    expect(result.text.length).toBeGreaterThan(500);
  });

  it("DOCX — teams-gravacao-discovery.docx (mammoth real)", async () => {
    const buffer = readFileSync(
      join(fixturesDir, "teams-gravacao-discovery.docx")
    );
    const mimeType = resolveSupportedMime({
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      name: "Gravação para Discovery.docx",
    });
    expect(mimeType).toBe(
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    );

    const result = await extractTextFromBuffer({
      buffer,
      mimeType: mimeType as SupportedMime,
      fileName: "Gravação para Discovery.docx",
    });

    expect(result.ok).toBe(true);
    expect(result.text).toContain("Monica");
    expect(result.text).toContain("transcrição");
    expect(result.text).not.toContain("PK");
  });

  it("PDF — delega para extractPdfText", async () => {
    mockExtractPdfText.mockResolvedValue({
      text: "Conteúdo extraído do PDF de teste",
      ok: true,
    });

    const result = await extractTextFromBuffer({
      buffer: Buffer.from("%PDF-1.4 fake"),
      mimeType: "application/pdf",
      fileName: "processo.pdf",
    });

    expect(mockExtractPdfText).toHaveBeenCalled();
    expect(result.ok).toBe(true);
    expect(result.text).toContain("PDF");
  });
});
