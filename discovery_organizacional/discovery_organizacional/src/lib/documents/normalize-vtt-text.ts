/** Decodifica entidades HTML comuns em cues VTT (ex.: Teams `&#231;` → ç). */
export function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&#(\d+);/g, (_, dec) =>
      String.fromCodePoint(Number.parseInt(dec, 10))
    )
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) =>
      String.fromCodePoint(Number.parseInt(hex, 16))
    )
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

/**
 * Normaliza texto de um cue VTT — remove tags de voz do Microsoft Teams
 * (`<v Speaker>...</v>`) e decodifica entidades HTML no conteúdo.
 */
export function normalizeVttCueText(text: string): string {
  const withoutTags = text
    .replace(/\r\n/g, "\n")
    .replace(/<v\s+[^>]*>/gi, "")
    .replace(/<\/v>/gi, "");

  return decodeHtmlEntities(withoutTags).trim();
}
