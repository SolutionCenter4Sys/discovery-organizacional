import { describe, expect, it } from "vitest";
import {
  formatDocumentOriginTooltip,
  isDocumentOriginObservation,
  parseDocumentOriginFilename,
} from "./document-origin";

describe("document-origin", () => {
  it("isDocumentOriginObservation detecta marcador", () => {
    expect(
      isDocumentOriginObservation("[Via documento: manual.pdf] Confiança: alta")
    ).toBe(true);
    expect(isDocumentOriginObservation("Resposta manual")).toBe(false);
    expect(isDocumentOriginObservation(null)).toBe(false);
  });

  it("parseDocumentOriginFilename extrai nome do arquivo", () => {
    expect(
      parseDocumentOriginFilename("[Via documento: SOP.pdf] Confiança: alta")
    ).toBe("SOP.pdf");
    expect(parseDocumentOriginFilename("sem marcador")).toBeNull();
  });

  it("formatDocumentOriginTooltip prioriza nome curto", () => {
    expect(
      formatDocumentOriginTooltip("[Via documento: manual.pdf] Confiança: alta")
    ).toBe("Via documento: manual.pdf");
  });
});
