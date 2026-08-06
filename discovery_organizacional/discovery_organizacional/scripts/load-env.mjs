import { existsSync, readFileSync } from "fs";
import path from "path";

/**
 * Parseia linhas KEY=VALUE (ignora comentários e linhas vazias).
 * @param {string} content
 * @param {Set<string>} preExisting — chaves já no ambiente antes de ler arquivos
 * @param {{ override?: boolean }} opts
 */
function applyEnvContent(content, preExisting, { override = false } = {}) {
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;

    const eq = line.indexOf("=");
    if (eq <= 0) continue;

    const key = line.slice(0, eq).trim();
    if (!key || preExisting.has(key)) continue;

    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (override || process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

/**
 * Carrega `.env` e `.env.local` da raiz do projeto (mesma convenção do Next.js).
 * Variáveis já definidas no shell têm prioridade.
 *
 * @param {string} rootDir — diretório raiz do repositório
 */
export function loadEnvFiles(rootDir) {
  const preExisting = new Set(Object.keys(process.env));
  const envPath = path.join(rootDir, ".env");
  const envLocalPath = path.join(rootDir, ".env.local");

  if (existsSync(envPath)) {
    applyEnvContent(readFileSync(envPath, "utf8"), preExisting, {
      override: false,
    });
  }
  if (existsSync(envLocalPath)) {
    applyEnvContent(readFileSync(envLocalPath, "utf8"), preExisting, {
      override: true,
    });
  }
}
