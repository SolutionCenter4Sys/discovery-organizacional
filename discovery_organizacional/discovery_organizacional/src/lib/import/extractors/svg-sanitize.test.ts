import { describe, expect, it } from "vitest";
import {
  assertSvgBufferSize,
  sanitizeSvgForParse,
} from "./svg-sanitize";

describe("sanitizeSvgForParse", () => {
  it("remove bloco script", () => {
    const input =
      '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script><rect/></svg>';
    const out = sanitizeSvgForParse(input);
    expect(out).not.toMatch(/<script/i);
    expect(out).toContain("<rect");
  });

  it("sanitiza ENTITY", () => {
    const input =
      '<!DOCTYPE svg [<!ENTITY xxe "bad">]><svg xmlns="http://www.w3.org/2000/svg"><rect/></svg>';
    const out = sanitizeSvgForParse(input);
    expect(out).not.toMatch(/<!ENTITY/i);
  });

  it("preserva SVG válido simples", () => {
    const input =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect x="1" y="1" width="8" height="8"/></svg>';
    expect(sanitizeSvgForParse(input)).toBe(input);
  });
});

describe("assertSvgBufferSize", () => {
  it("lança para buffer acima do limite", () => {
    const big = Buffer.alloc(21 * 1024 * 1024);
    expect(() => assertSvgBufferSize(big)).toThrow(
      "SVG excede tamanho máximo permitido."
    );
  });
});
