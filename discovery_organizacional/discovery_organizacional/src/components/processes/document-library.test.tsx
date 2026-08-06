import { describe, expect, it } from "vitest";
import {
  documentStatusLabel,
  formatFileSize,
  formatMimeLabel,
} from "./document-library-format";

describe("document-library-format", () => {
  it("formatMimeLabel abrevia tipos conhecidos", () => {
    expect(formatMimeLabel("application/pdf")).toBe("PDF");
    expect(formatMimeLabel("text/vtt")).toBe("VTT");
    expect(formatMimeLabel("image/png")).toBe("Imagem");
  });

  it("formatFileSize humaniza bytes", () => {
    expect(formatFileSize(2048)).toBe("2 KB");
    expect(formatFileSize(2 * 1024 * 1024)).toBe("2.0 MB");
  });

  it("documentStatusLabel reflete has_extracted_text", () => {
    expect(documentStatusLabel(true)).toBe("Já analisado");
    expect(documentStatusLabel(false)).toBe("Aguardando análise");
  });
});
