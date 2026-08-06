import { describe, expect, it } from "vitest";
import {
  decodeHtmlEntities,
  normalizeVttCueText,
} from "./normalize-vtt-text";

describe("decodeHtmlEntities", () => {
  it("decodifica entidade numérica decimal", () => {
    expect(decodeHtmlEntities("Foga&#231;a")).toBe("Fogaça");
  });

  it("decodifica entidades nomeadas", () => {
    expect(decodeHtmlEntities("a &amp; b &lt;c&gt;")).toBe("a & b <c>");
  });
});

describe("normalizeVttCueText", () => {
  it("remove tags de voz do Teams e decodifica speaker", () => {
    const raw =
      "<v Monica Foga&#231;a de Aguiar Mansano>Boa tarde,\r\naqui é uma gravação</v>";
    expect(normalizeVttCueText(raw)).toBe(
      "Boa tarde,\naqui é uma gravação"
    );
  });
});
