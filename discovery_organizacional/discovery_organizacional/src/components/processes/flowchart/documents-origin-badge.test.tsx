import { describe, expect, it } from "vitest";

function documentCountFromRef(
  source_ref: Record<string, unknown> | null
): number | null {
  if (!source_ref?.fromDocuments) return null;
  const count = source_ref.documentCount;
  if (typeof count === "number" && count > 0) return count;
  const names = source_ref.fileNames;
  if (Array.isArray(names) && names.length > 0) return names.length;
  return null;
}

function badgeLabel(count: number): string {
  return count === 1
    ? "Baseado em 1 documento"
    : `Baseado em ${count} documentos`;
}

describe("DocumentsOriginBadge helpers", () => {
  it("ignora source_ref sem fromDocuments", () => {
    expect(documentCountFromRef({ boardId: "x" })).toBeNull();
  });

  it("usa documentCount", () => {
    expect(
      documentCountFromRef({ fromDocuments: true, documentCount: 3 })
    ).toBe(3);
    expect(badgeLabel(3)).toBe("Baseado em 3 documentos");
  });

  it("fallback para fileNames", () => {
    expect(
      documentCountFromRef({
        fromDocuments: true,
        fileNames: ["a.pdf", "b.docx"],
      })
    ).toBe(2);
    expect(badgeLabel(1)).toBe("Baseado em 1 documento");
  });
});
