#!/usr/bin/env node
/**
 * Carrega configuração de deploy HML/PRD.
 * Preferência: .cursor/deploy/environments.local.json (gitignored).
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const APP_ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const DEPLOY_DIR = join(APP_ROOT, ".cursor/deploy");
const LOCAL_PATH = join(DEPLOY_DIR, "environments.local.json");
const EXAMPLE_PATH = join(DEPLOY_DIR, "environments.example.json");

/** @typedef {{ branch: string; webhookUrl: string; appUrl: string; appEnv: string; panelProject?: string; panelService?: string }} DeployEnv */
/** @typedef {{ hml: DeployEnv; prd: DeployEnv }} DeployConfig */

/**
 * @param {string} envKey
 * @returns {DeployEnv}
 */
export function getEnvironment(envKey) {
  const config = loadEnvironments();
  const env = config[envKey];
  if (!env) {
    throw new Error(`Ambiente desconhecido: ${envKey}. Use hml ou prd.`);
  }
  return env;
}

/** @returns {DeployConfig} */
export function loadEnvironments() {
  const path = existsSync(LOCAL_PATH) ? LOCAL_PATH : EXAMPLE_PATH;
  if (!existsSync(path)) {
    throw new Error(
      `Config ausente. Copie ${EXAMPLE_PATH} para ${LOCAL_PATH} e preencha webhookUrl.`,
    );
  }

  /** @type {DeployConfig} */
  const config = JSON.parse(readFileSync(path, "utf8"));

  for (const key of ["hml", "prd"]) {
    const entry = config[key];
    if (!entry?.webhookUrl || entry.webhookUrl === "COLE_AQUI") {
      throw new Error(
        `webhookUrl de "${key}" não configurado em ${path}`,
      );
    }
    if (!entry.appUrl) {
      throw new Error(`appUrl de "${key}" ausente em ${path}`);
    }
  }

  return config;
}

/**
 * @param {string[]} argv
 * @returns {{ env: string; flags: Set<string> }}
 */
export function parseArgs(argv) {
  const flags = new Set();
  let env = "";

  for (const arg of argv) {
    if (arg === "--skip-gate" || arg === "--skip-push" || arg === "--skip-verify") {
      flags.add(arg.slice(2));
    } else if (arg.startsWith("--env=")) {
      env = arg.slice("--env=".length);
    } else if (arg === "--env") {
      continue;
    } else if (!arg.startsWith("-") && !env && (arg === "hml" || arg === "prd" || arg === "both")) {
      env = arg;
    }
  }

  const envIndex = argv.indexOf("--env");
  if (envIndex >= 0 && argv[envIndex + 1]) {
    env = argv[envIndex + 1];
  }

  return { env, flags };
}

export { APP_ROOT };
