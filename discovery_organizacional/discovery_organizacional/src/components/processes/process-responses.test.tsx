import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ResponseOriginBadge } from "./response-origin-badge";

describe("ResponseOriginBadge", () => {
  it("renderiza ícone quando observations contém marcador de documento", () => {
    const html = renderToStaticMarkup(
      <ResponseOriginBadge observations="[Via documento: SOP.pdf] Confiança: alta" />
    );

    expect(html).toContain('aria-label="Resposta originada de documento"');
    expect(html).toContain("Via documento: SOP.pdf");
  });

  it("não renderiza quando sem marcador", () => {
    const html = renderToStaticMarkup(
      <ResponseOriginBadge observations="Resposta manual" />
    );

    expect(html).toBe("");
  });
});

describe("ProcessResponses integration", () => {
  it("badge distingue origem documental vs manual", () => {
    const withDoc = renderToStaticMarkup(
      <ResponseOriginBadge observations="[Via documento: x.pdf]" />
    );
    const withoutDoc = renderToStaticMarkup(
      <ResponseOriginBadge observations="" />
    );

    expect(withDoc.length).toBeGreaterThan(0);
    expect(withoutDoc).toBe("");
  });
});
