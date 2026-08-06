#!/usr/bin/env node
/**
 * Cliente REST do painel Easypanel (`/api/rpc`).
 *
 * Existe para o verify enxergar o que o webhook não conta: status da action de
 * deploy e se o container realmente ficou de pé. Build "Success" com container
 * morto foi a causa do outage de PRD que passou 8 dias despercebido.
 *
 * Credenciais: .cursor/deploy/easypanel-mcp.env (gitignored).
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { APP_ROOT } from "./load-environments.mjs";

const CREDENTIALS_PATH = join(APP_ROOT, ".cursor/deploy/easypanel-mcp.env");

/** @typedef {{ baseUrl: string; token: string }} PanelCredentials */

/** @returns {PanelCredentials | null} */
export function loadPanelCredentials() {
  const fromEnv = process.env.EASYPANEL_URL && process.env.EASYPANEL_TOKEN;
  if (fromEnv) {
    return {
      baseUrl: process.env.EASYPANEL_URL.replace(/\/$/, ""),
      token: process.env.EASYPANEL_TOKEN,
    };
  }

  if (!existsSync(CREDENTIALS_PATH)) return null;

  /** @type {Record<string, string>} */
  const parsed = {};
  for (const line of readFileSync(CREDENTIALS_PATH, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    parsed[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim();
  }

  if (!parsed.EASYPANEL_URL || !parsed.EASYPANEL_TOKEN) return null;

  return {
    baseUrl: parsed.EASYPANEL_URL.replace(/\/$/, ""),
    token: parsed.EASYPANEL_TOKEN,
  };
}

/**
 * @param {PanelCredentials} creds
 * @param {string} procedure — ex.: "actions/listActions"
 * @param {Record<string, unknown>} input
 */
async function call(creds, procedure, input) {
  const res = await fetch(`${creds.baseUrl}/api/rpc/${procedure}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${creds.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ json: input }),
    signal: AbortSignal.timeout(20_000),
  });

  if (!res.ok) {
    throw new Error(`${procedure} → HTTP ${res.status}`);
  }

  const body = await res.json();
  return body?.json;
}

/**
 * Última action de deploy do serviço.
 *
 * @param {PanelCredentials} creds
 * @param {{ panelProject: string; panelService: string }} target
 * @returns {Promise<{ status: string; description: string; updatedAt: string } | null>}
 */
export async function getLatestDeployAction(creds, target) {
  const actions = await call(creds, "actions/listActions", {
    projectName: target.panelProject,
    serviceName: target.panelService,
  });

  if (!Array.isArray(actions)) return null;

  const deploy = actions.find((a) => a?.type === "deployment") ?? actions[0];
  if (!deploy) return null;

  return {
    status: String(deploy.status ?? "unknown"),
    description: String(deploy.description ?? ""),
    updatedAt: String(deploy.updatedAt ?? ""),
  };
}

/**
 * Containers em execução do stack compose.
 *
 * @param {PanelCredentials} creds
 * @param {{ panelProject: string; panelService: string }} target
 * @returns {Promise<Array<{ name: string; state: string; status: string }>>}
 */
export async function getRunningContainers(creds, target) {
  const containers = await call(creds, "projects/getDockerContainers", {
    service: `${target.panelProject}_${target.panelService}`,
  });

  if (!Array.isArray(containers)) return [];

  return containers.map((c) => ({
    name: String(c?.Names?.[0] ?? "").replace(/^\//, ""),
    state: String(c?.State ?? "unknown"),
    status: String(c?.Status ?? ""),
  }));
}

/**
 * O container do app (não o minio) está rodando?
 *
 * @param {Array<{ name: string; state: string }>} containers
 */
export function hasRunningFrontend(containers) {
  return containers.some(
    (c) => c.name.includes("-frontend-") && c.state === "running"
  );
}
