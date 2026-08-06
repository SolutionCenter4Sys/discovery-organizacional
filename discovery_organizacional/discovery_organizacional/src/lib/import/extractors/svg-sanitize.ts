/**
 * Sanitização SVG server-side antes do parse com svgson.
 * svgson não desabilita entidades externas — mitigação pragmática via string.
 */

const DANGEROUS_PATTERNS = [
  /<!DOCTYPE[^>]*\[/i,
  /<!ENTITY/i,
  /<script[\s>]/i,
  /javascript:/i,
  /data:text\/html/i,
];

export function sanitizeSvgForParse(svg: string): string {
  let out = svg;
  for (const re of DANGEROUS_PATTERNS) {
    if (re.test(out)) {
      out = out.replace(re, "");
    }
  }
  out = out.replace(
    /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
    ""
  );
  return out;
}

export function assertSvgBufferSize(
  buffer: Buffer,
  maxBytes = 20 * 1024 * 1024
): void {
  if (buffer.length > maxBytes) {
    throw new Error("SVG excede tamanho máximo permitido.");
  }
}
