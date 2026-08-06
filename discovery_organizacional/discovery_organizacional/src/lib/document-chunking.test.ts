import { describe, expect, it, vi } from "vitest";
import { DOC_CHAR_LIMIT, CHUNK_SIZE, prepareDocumentContent } from "@/lib/document-chunking";

vi.mock("@/lib/agents/openai-client", () => ({
  callTextAgent: vi.fn(async ({ userPrompt }: { userPrompt: string }) => {
    return `Resumo: ${userPrompt.slice(0, 40)}...`;
  }),
}));

describe("prepareDocumentContent", () => {
  it("retorna texto integral quando abaixo do limite", async () => {
    const text = "Processo curto de conciliação fiscal.";
    const result = await prepareDocumentContent(text, "doc.txt");
    expect(result).toBe(text);
  });

  it("sumariza em chunks quando excede DOC_CHAR_LIMIT", async () => {
    const text = "x".repeat(DOC_CHAR_LIMIT + CHUNK_SIZE);
    const result = await prepareDocumentContent(text, "longo.txt");
    expect(result).toContain("[RESUMO CONSOLIDADO DE");
    expect(result).toContain("longo.txt");
  });
});

describe("document-chunking constants", () => {
  it("expõe limites documentados", () => {
    expect(DOC_CHAR_LIMIT).toBe(40_000);
    expect(CHUNK_SIZE).toBe(10_000);
  });
});
