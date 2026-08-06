import fs from "fs/promises";
import path from "path";
import {
  assertSafeStorageKey,
  buildFileKey,
} from "@/lib/storage/storage-keys";
import { getDocumentsStoragePath } from "@/lib/storage/storage-env";

export { buildFileKey };

let storageRootEnsured = false;

function isDockerVolumeStoragePath(root: string): boolean {
  const configured = process.env.DOCUMENTS_STORAGE_PATH?.trim();
  if (configured === "/data/documents") return true;
  if (!configured && process.env.NODE_ENV === "production") {
    return path.resolve("/data/documents") === path.resolve(root);
  }
  return false;
}

/** Cria pasta raiz e `processes/`; falha se path não for gravável. */
export async function ensureStorageRoot(): Promise<void> {
  const root = getDocumentsStoragePath();
  const processesDir = path.join(root, "processes");
  try {
    await fs.mkdir(processesDir, { recursive: true });
    await fs.access(root, fs.constants.W_OK);
  } catch (err) {
    const code =
      err && typeof err === "object" && "code" in err
        ? String(err.code)
        : "";
    const hint =
      code === "EACCES"
        ? isDockerVolumeStoragePath(root)
          ? " Verifique permissões do volume Docker (entrypoint deve executar chown para o usuário nextjs)."
          : " Defina DOCUMENTS_STORAGE_PATH para um diretório gravável (ex.: ./data/documents em dev)."
        : "";
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(
      `Não foi possível preparar armazenamento de documentos em ${root}: ${message}.${hint}`
    );
  }
  storageRootEnsured = true;
}

async function ensureRootOnce(): Promise<void> {
  if (!storageRootEnsured) {
    await ensureStorageRoot();
  }
}

export async function fsUploadObject(input: {
  key: string;
  buffer: Buffer;
  contentType: string;
}): Promise<string> {
  void input.contentType;
  await ensureRootOnce();
  const abs = resolveKeyToAbsolute(input.key);
  await fs.mkdir(path.dirname(abs), { recursive: true });
  await fs.writeFile(abs, input.buffer);
  return input.key;
}

function resolveKeyToAbsolute(key: string): string {
  assertSafeStorageKey(key);
  const root = path.resolve(getDocumentsStoragePath());
  const abs = path.resolve(root, key.replace(/\\/g, "/"));
  const relative = path.relative(root, abs);
  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new Error("file_key inválida");
  }
  return abs;
}

export async function fsDownloadObject(key: string): Promise<Buffer> {
  const abs = resolveKeyToAbsolute(key);
  return fs.readFile(abs);
}

export async function fsDeleteObject(key: string): Promise<void> {
  const abs = resolveKeyToAbsolute(key);
  try {
    await fs.unlink(abs);
  } catch (err) {
    if (
      err &&
      typeof err === "object" &&
      "code" in err &&
      err.code === "ENOENT"
    ) {
      return;
    }
    throw err;
  }
}

/** Apenas para testes — limpa estado se necessário no futuro. */
export function resetFilesystemStorageForTests(): void {
  // Sem singleton; hook para simetria.
}
