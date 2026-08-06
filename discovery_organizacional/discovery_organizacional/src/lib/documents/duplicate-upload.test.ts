import { describe, expect, it } from "vitest";
import { isExactDocumentDuplicate } from "./duplicate-upload";
import type { ProcessDocumentListItem } from "@/types";

function doc(
  overrides: Partial<ProcessDocumentListItem> & Pick<ProcessDocumentListItem, "file_name">
): ProcessDocumentListItem {
  return {
    id: "doc-1",
    uploaded_at: "2026-01-01T00:00:00Z",
    mime_type: "application/pdf",
    file_size: 1024,
    has_extracted_text: true,
    can_download: true,
    file_key: "key",
    ...overrides,
  };
}

describe("isExactDocumentDuplicate", () => {
  it("detecta mesmo file_name e file_size", () => {
    const existing = [doc({ file_name: "sop.pdf", file_size: 2048 })];
    expect(isExactDocumentDuplicate("sop.pdf", 2048, existing)).toBe(true);
  });

  it("permite mesmo nome com tamanho diferente (substituição)", () => {
    const existing = [doc({ file_name: "sop.pdf", file_size: 2048 })];
    expect(isExactDocumentDuplicate("sop.pdf", 4096, existing)).toBe(false);
  });

  it("permite arquivo novo", () => {
    const existing = [doc({ file_name: "outro.pdf", file_size: 100 })];
    expect(isExactDocumentDuplicate("sop.pdf", 100, existing)).toBe(false);
  });
});
