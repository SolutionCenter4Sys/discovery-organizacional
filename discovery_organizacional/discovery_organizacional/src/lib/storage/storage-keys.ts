import { randomUUID } from "crypto";

function sanitizeFileName(fileName: string): string {
  const base = fileName.split(/[/\\]/).pop() ?? fileName;
  return base.replace(/[^a-zA-Z0-9._-]/g, "_") || "document";
}

function sanitizeProcessId(processId: string): string {
  const safe = processId.replace(/[^a-zA-Z0-9-]/g, "");
  if (!safe) {
    throw new Error("processId inválido para file_key");
  }
  return safe;
}

/** Gera key relativa: processes/{processId}/{uuid}-{sanitizedFileName} */
export function buildFileKey(processId: string, fileName: string): string {
  const safeProcessId = sanitizeProcessId(processId);
  const safe = sanitizeFileName(fileName);
  return `processes/${safeProcessId}/${randomUUID()}-${safe}`;
}

/** Valida key relativa — rejeita traversal e paths absolutos. */
export function assertSafeStorageKey(key: string): void {
  const normalized = key.replace(/\\/g, "/");
  if (
    !normalized ||
    normalized.startsWith("/") ||
    normalized.includes("..") ||
    normalized.includes("\0")
  ) {
    throw new Error("file_key inválida");
  }
}
