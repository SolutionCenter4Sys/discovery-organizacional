import { describe, expect, it, vi } from "vitest";

vi.mock("cheerio", () => ({
  load: (wrapped: string) => {
    const inner = wrapped.replace(/^<div>/, "").replace(/<\/div>$/, "");
    const text = inner
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    return () => ({
      text: () => text,
    });
  },
}));

import { parseDenseCard, stripHtml } from "./parse-dense-card";

describe("parseDenseCard", () => {
  it("extrai responsavel e systems de HTML denso", () => {
    const html =
      "<strong>RESPONSÁVEL:</strong> João Silva<br/><strong>SISTEMAS RELACIONADAS:</strong> SAP, Excel";
    const result = parseDenseCard(html);
    expect(result.responsavel).toBe("João Silva");
    expect(result.systems).toEqual(["SAP", "Excel"]);
  });

  it("stripHtml remove tags preservando texto", () => {
    expect(stripHtml("<b>Texto</b>")).toBe("Texto");
  });
});
