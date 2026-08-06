const DOC_ORIGIN_PREFIX = "[Via documento:";

export function isDocumentOriginObservation(
  observations?: string | null
): boolean {
  return Boolean(observations?.includes(DOC_ORIGIN_PREFIX));
}

/** Extrai nome do arquivo de observations com marcador [Via documento: nome]. */
export function parseDocumentOriginFilename(
  observations?: string | null
): string | null {
  if (!observations) return null;
  const match = observations.match(/\[Via documento:\s*([^\]]+)\]/);
  return match?.[1]?.trim() ?? null;
}

export function formatDocumentOriginTooltip(
  observations?: string | null
): string | undefined {
  if (!observations) return undefined;
  const fileName = parseDocumentOriginFilename(observations);
  if (fileName) {
    return `Via documento: ${fileName}`;
  }
  return observations;
}
