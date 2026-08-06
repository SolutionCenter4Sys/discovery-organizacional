#!/usr/bin/env node
/**
 * Dispara webhook de deploy Easypanel (compose).
 * Uso: node scripts/deploy/trigger-deploy.mjs --env hml|prd
 */
import { getEnvironment, parseArgs } from "./load-environments.mjs";

const { env } = parseArgs(process.argv.slice(2));

if (!env || (env !== "hml" && env !== "prd")) {
  console.error("Uso: node scripts/deploy/trigger-deploy.mjs --env hml|prd");
  process.exit(1);
}

const target = getEnvironment(env);

console.log(`► Disparando deploy ${env.toUpperCase()} (${target.appEnv})...`);
console.log(`  Branch esperada: ${target.branch}`);
console.log(`  App: ${target.appUrl}\n`);

let response;
try {
  response = await fetch(target.webhookUrl, {
    method: "GET",
    redirect: "follow",
  });
} catch (err) {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`✗ Falha ao chamar webhook: ${message}`);
  process.exit(1);
}

const body = await response.text();

if (!response.ok) {
  console.error(`✗ Webhook retornou HTTP ${response.status}`);
  if (body) console.error(body.slice(0, 500));
  process.exit(1);
}

console.log(`✓ Webhook aceito — HTTP ${response.status}`);
if (body.trim()) {
  console.log(`  Resposta: ${body.trim().slice(0, 200)}`);
}
console.log("\nBuild assíncrono iniciado no Easypanel. Use verify-deploy para aguardar.\n");
