import type { ProcessDocumentListItem } from "@/types";

export const DUPLICATE_DOCUMENT_MESSAGE = "Documento já enviado";

/** Mesmo nome e tamanho em bytes — upload redundante (DOC-22). */
export function isExactDocumentDuplicate(
  fileName: string,
  fileSize: number,
  existing: ProcessDocumentListItem[]
): boolean {
  return existing.some(
    (d) => d.file_name === fileName && d.file_size === fileSize
  );
}
