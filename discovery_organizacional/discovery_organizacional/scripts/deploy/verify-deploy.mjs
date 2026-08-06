#!/usr/bin/env node
/**
 * Portão final do deploy: só sai 0 quando o app está de fato servindo.
 *
 * Três sinais, nessa ordem — nenhum sozinho é suficiente:
 *   1. Action do painel  → falha rápido em runc/build error (não espera timeout)
 *   2. Container running → pega o caso "build Success, container morre no init"
 *   3. GET /api/health   → pega o caso "container up, app não conecta no banco"
 *
 * Uso: node scripts/deploy/verify-deploy.mjs --env hml|prd [--timeout-ms=600000]
 */
import { getEnvironment, parseArgs } from "./load-environments.mjs";
import {
  getLatestDeployAction,
  getRunningContainers,
  hasRunningFrontend,
  loadPanelCredentials,
} from "./panel-client.mjs";

const OK_STATUSES = new Set([200, 302, 307]);
const DEFAULT_INTERVAL_MS = 15_000;
const DEFAULT_TIMEOUT_MS = 600_000;

const args = process.argv.slice(2);
const { env } = parseArgs(args);

let intervalMs = DEFAULT_INTERVAL_MS;
let timeoutMs = DEFAULT_TIMEOUT_MS;

for (const arg of args) {
  if (arg.startsWith("--interval-ms=")) {
    intervalMs = Number(arg.slice("--interval-ms=".length));
  }
  if (arg.startsWith("--timeout-ms=")) {
    timeoutMs = Number(arg.slice("--timeout-ms=".length));
  }
}

if (!env || (env !== "hml" && env !== "prd")) {
  console.error(
    "Uso: node scripts/deploy/verify-deploy.mjs --env hml|prd [--timeout-ms=600000]",
  );
  process.exit(1);
}

const target = getEnvironment(env);
const baseUrl = target.appUrl.replace(/\/$/, "");
const healthUrl = `${baseUrl}/api/health`;
const deadline = Date.now() + timeoutMs;
const startedAt = Date.now();

const credentials = loadPanelCredentials();
const canInspectPanel = Boolean(
  credentials && target.panelProject && target.panelService,
);

console.log(`► Verificando deploy ${env.toUpperCase()} em ${baseUrl}`);
console.log(
  `  Intervalo: ${intervalMs / 1000}s | Timeout: ${timeoutMs / 1000}s`,
);
console.log(
  canInspectPanel
    ? "  Painel: action + container inspecionáveis\n"
    : "  Painel: credenciais ausentes — apenas probe HTTP (ver MCP-SETUP.md)\n",
);

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function elapsedSeconds() {
  return Math.round((Date.now() - startedAt) / 1000);
}

/** Falha imediata quando o painel já marcou a action como erro. */
function abortOnFailedAction(action) {
  if (!action || action.status !== "error") return false;
  console.error(
    `\n✗ Deploy falhou no painel — action "${action.description}" status=error`,
  );
  console.error(
    "  Cheque o build log. Se for runc (`exec: \"node\"/\"/bin/sh\" not found`),",
  );
  console.error(
    "  o storage do host está corrompido: rode o prune (ver reference.md).",
  );
  return true;
}

let sawRunningFrontend = false;

while (Date.now() < deadline) {
  if (canInspectPanel) {
    try {
      const action = await getLatestDeployAction(credentials, target);
      if (abortOnFailedAction(action)) process.exit(1);

      const containers = await getRunningContainers(credentials, target);
      sawRunningFrontend = hasRunningFrontend(containers);

      if (!sawRunningFrontend) {
        console.log(
          `  [${elapsedSeconds()}s] container frontend ainda não está running` +
            ` (action=${action?.status ?? "?"})`,
        );
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.log(`  [${elapsedSeconds()}s] painel indisponível: ${message}`);
    }
  }

  try {
    const response = await fetch(healthUrl, {
      method: "GET",
      redirect: "manual",
      signal: AbortSignal.timeout(15_000),
    });

    if (response.status === 200) {
      const payload = await response.json().catch(() => null);
      if (payload?.status === "ok") {
        console.log(
          `\n✓ Deploy verificado — /api/health ok (${elapsedSeconds()}s)`,
        );
        if (payload.appEnv && payload.appEnv !== target.appEnv) {
          console.warn(
            `  Aviso: APP_ENV=${payload.appEnv}, esperado ${target.appEnv}.`,
          );
        }
        process.exit(0);
      }
      console.log(
        `  [${elapsedSeconds()}s] /api/health degradado: ${JSON.stringify(payload)}`,
      );
    } else if (response.status === 404 || response.status === 401) {
      // Imagem antiga sem /api/health (o proxy responde 401 em rota desconhecida)
      // — cai para o probe da raiz.
      const root = await fetch(baseUrl, {
        method: "GET",
        redirect: "manual",
        signal: AbortSignal.timeout(15_000),
      });
      if (OK_STATUSES.has(root.status)) {
        console.log(
          `\n✓ App respondendo — HTTP ${root.status} (${elapsedSeconds()}s)`,
        );
        console.warn(
          "  Aviso: /api/health ausente nesta imagem — deploy antigo, sem readiness real.",
        );
        process.exit(0);
      }
      console.log(
        `  [${elapsedSeconds()}s] sem /api/health e raiz HTTP ${root.status}`,
      );
    } else {
      console.log(`  [${elapsedSeconds()}s] /api/health HTTP ${response.status}`);
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.log(`  [${elapsedSeconds()}s] ${message}`);
  }

  await sleep(intervalMs);
}

console.error(
  `\n✗ DEPLOY NÃO VERIFICADO após ${timeoutMs / 1000}s — trate como incidente.`,
);
if (canInspectPanel && !sawRunningFrontend) {
  console.error(
    "  Container frontend nunca ficou running: erro de init (runc/entrypoint), não de código.",
  );
}
console.error(
  "  Playbook: .cursor/skills/easypanel-deploy/reference.md § Container não sobe",
);
process.exit(1);
