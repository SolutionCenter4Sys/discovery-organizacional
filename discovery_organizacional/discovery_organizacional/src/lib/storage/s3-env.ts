export interface S3Config {
  endpoint: string;
  bucket: string;
  accessKey: string;
  secretKey: string;
}

const REQUIRED_VARS = [
  "S3_ENDPOINT",
  "S3_BUCKET",
  "S3_ACCESS_KEY",
  "S3_SECRET_KEY",
] as const;

function readEnv(name: (typeof REQUIRED_VARS)[number]): string {
  return process.env[name]?.trim() ?? "";
}

function missingS3Vars(): string[] {
  return REQUIRED_VARS.filter((name) => readEnv(name).length === 0);
}

function throwMissingS3Vars(missing: string[]): never {
  throw new Error(
    `Variáveis S3 obrigatórias ausentes ou vazias: ${missing.join(", ")}. ` +
      "Configure S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY e S3_SECRET_KEY. " +
      "Em dev sem MinIO, use S3_SKIP_VALIDATION=1 apenas para boot — operações S3 exigem as vars."
  );
}

/**
 * Retorna configuração S3/MinIO a partir de variáveis de ambiente.
 * Lança se alguma variável obrigatória estiver ausente ou vazia.
 */
export function getS3Config(): S3Config {
  const missing = missingS3Vars();
  if (missing.length > 0) {
    throwMissingS3Vars(missing);
  }
  return {
    endpoint: readEnv("S3_ENDPOINT"),
    bucket: readEnv("S3_BUCKET"),
    accessKey: readEnv("S3_ACCESS_KEY"),
    secretKey: readEnv("S3_SECRET_KEY"),
  };
}

/**
 * Valida presença das variáveis S3 obrigatórias.
 * Em dev, S3_SKIP_VALIDATION=1 permite boot sem MinIO (testes locais).
 * Em produção, sempre exige as quatro variáveis.
 */
export function validateS3Env(): void {
  if (process.env.S3_SKIP_VALIDATION === "1") {
    return;
  }

  if (process.env.NODE_ENV !== "production") {
    const allPresent = REQUIRED_VARS.every((name) => readEnv(name).length > 0);
    if (!allPresent) {
      return;
    }
  }

  const missing = missingS3Vars();
  if (missing.length > 0) {
    throwMissingS3Vars(missing);
  }
}

const MIN_PRESIGN_EXPIRES_SECONDS = 60;
const DEFAULT_PRESIGN_EXPIRES_SECONDS = 900;

/**
 * Expiração de presigned URL em segundos (env S3_PRESIGN_EXPIRES_SECONDS, default 15min).
 */
export function getPresignExpiresSeconds(): number {
  const raw = process.env.S3_PRESIGN_EXPIRES_SECONDS?.trim();
  if (!raw) return DEFAULT_PRESIGN_EXPIRES_SECONDS;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < MIN_PRESIGN_EXPIRES_SECONDS) {
    return DEFAULT_PRESIGN_EXPIRES_SECONDS;
  }
  return parsed;
}

/** Apenas para testes — limpa cache se necessário no futuro. */
export function resetS3EnvCacheForTests(): void {
  // Sem cache hoje; hook para simetria com org/context.
}
