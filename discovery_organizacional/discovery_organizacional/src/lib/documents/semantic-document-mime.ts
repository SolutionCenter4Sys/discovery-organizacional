import { resolveSupportedMime } from "@/lib/documents/resolve-supported-mime";
import type { SupportedMime } from "@/lib/documents/extract-text";

const SEMANTIC_EXTENSIONS = [".pdf", ".docx", ".txt", ".vtt"] as const;

export function isSemanticDocumentFile(file: {
  type: string;
  name: string;
}): boolean {
  if (resolveSupportedMime(file)) return true;
  const lower = file.name.toLowerCase();
  return SEMANTIC_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

export function resolveSemanticMime(file: {
  type: string;
  name: string;
}): SupportedMime | null {
  return resolveSupportedMime(file);
}
