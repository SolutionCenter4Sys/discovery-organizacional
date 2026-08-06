import {
  isSupportedMime,
  type SupportedMime,
} from "@/lib/documents/extract-text";

function normalizeMimeType(type: string): string {
  return type.split(";")[0]?.trim() ?? "";
}

/** Resolve MIME suportado a partir do tipo do File ou extensão do nome. */
export function resolveSupportedMime(file: {
  type: string;
  name: string;
}): SupportedMime | null {
  const mimeType = normalizeMimeType(file.type);
  if (mimeType && isSupportedMime(mimeType)) {
    return mimeType;
  }

  const lower = file.name.toLowerCase();
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".docx")) {
    return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  }
  if (lower.endsWith(".txt")) return "text/plain";
  if (lower.endsWith(".vtt")) return "text/vtt";

  return null;
}
