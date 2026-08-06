export function formatMimeLabel(mime: string | null): string {
  if (!mime) return "—";
  if (mime === "application/pdf") return "PDF";
  if (
    mime ===
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    return "DOCX";
  }
  if (mime === "text/plain") return "TXT";
  if (mime === "text/vtt") return "VTT";
  if (mime.startsWith("image/")) return "Imagem";
  return mime.split("/").pop()?.toUpperCase() ?? mime;
}

export function formatFileSize(bytes: number | null): string {
  if (bytes == null || bytes <= 0) return "—";
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function documentStatusLabel(hasExtractedText: boolean): string {
  return hasExtractedText ? "Já analisado" : "Aguardando análise";
}
