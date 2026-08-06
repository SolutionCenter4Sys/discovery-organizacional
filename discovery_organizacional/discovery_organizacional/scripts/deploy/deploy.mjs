#!/usr/bin/env node
/**
 * Orquestrador de deploy Easypanel.
 * Uso: node scripts/deploy/deploy.mjs --env hml|prd|both [--skip-gate] [--skip-verify]
 *
 * Push git não é feito aqui — o agente/skill faz na fase 3 quando o usuário pedir.
 */
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "./load-environments.mjs";

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));

const { env, flags } = parseArgs(process.argv.slice(2));

if (!env || !["hml", "prd", "both"].includes(env)) {
  console.error(
    "Uso: node scripts/deploy/deploy.mjs --env hml|prd|both [--skip-gate] [--skip-verify]",
  );
  process.exit(1);
}

const targets = env === "both" ? ["hml", "prd"] : [env];

// PRD não tem "deploy sem verificar": build Success não prova que o app subiu.
if (flags.has("skip-verify") && targets.includes("prd")) {
  console.error(
    "✗ --skip-verify é proibido em PRD. Deploy só termina quando /api/health responde.",
  );
  process.exit(1);
}

/**
 * @param {string} script
 * @param {string[]} extraArgs
 */
function runNodeScript(script, extraArgs = []) {
  const scriptPath = join(SCRIPT_DIR, script);
  const result = spawnSync(process.execPath, [scriptPath, ...extraArgs], {
    stdio: "inherit",
    shell: false,
  });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
console.log(` Orchestra — Deploy Easypanel (${env.toUpperCase()})`);
console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

if (!flags.has("skip-gate")) {
  runNodeScript("pre-deploy-gate.mjs");
}

for (const target of targets) {
  console.log(`\n── Ambiente: ${target.toUpperCase()} ──\n`);

  runNodeScript("trigger-deploy.mjs", ["--env", target]);

  if (!flags.has("skip-verify")) {
    runNodeScript("verify-deploy.mjs", ["--env", target]);
  }

  if (env === "both" && target === "hml") {
    console.log("\n✓ HML ok — prosseguindo para PRD.\n");
  }
}

console.log(`\n✓ Deploy ${env.toUpperCase()} concluído e verificado.\n`);
