import path from "path";
import { validateS3Env } from "@/lib/storage/s3-env";

export type StorageBackend = "filesystem" | "s3";

export function getStorageBackend(): StorageBackend {
  const raw = process.env.STORAGE_BACKEND?.trim().toLowerCase();
  if (raw === "s3") return "s3";
  if (raw === "filesystem" || !raw) return "filesystem";
  throw new Error(
    `STORAGE_BACKEND inválido: "${raw}". Use "filesystem" ou "s3".`
  );
}

export function getDocumentsStoragePath(): string {
  const configured = process.env.DOCUMENTS_STORAGE_PATH?.trim();
  if (configured) return path.resolve(configured);
  if (process.env.NODE_ENV === "production") {
    return path.resolve("/data/documents");
  }
  return path.resolve(process.cwd(), "data", "documents");
}

export function isFilesystemBackend(): boolean {
  return getStorageBackend() === "filesystem";
}

export function isS3Backend(): boolean {
  return getStorageBackend() === "s3";
}

/**
 * Valida env conforme backend ativo.
 * S3_SKIP_VALIDATION=1 ignora validação S3 (dev).
 */
export function validateStorageEnv(): void {
  const backend = getStorageBackend();
  if (backend === "s3") {
    if (process.env.S3_SKIP_VALIDATION === "1") return;
    validateS3Env();
    return;
  }

  getDocumentsStoragePath();
}
