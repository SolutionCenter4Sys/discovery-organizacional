#!/usr/bin/env node
/**
 * Gate de qualidade pré-deploy — espelha o stage builder do Dockerfile.
 * Uso: npm run deploy:gate
 */
import { spawnSync } from "node:child_process";

const steps = [
  { name: "Regressão", cmd: "npm", args: ["run", "test:regression"] },
  { name: "Lint", cmd: "npm", args: ["run", "lint"] },
];

console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
console.log(" Orchestra — Pre-deploy gate");
console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

let failed = 0;

for (const step of steps) {
  process.stdout.write(`► ${step.name}... `);
  const result = spawnSync(step.cmd, step.args, {
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (result.status !== 0) {
    console.error(`\n✗ Falhou: ${step.name}\n`);
    failed++;
  } else {
    console.log(`\n✓ ${step.name}\n`);
  }
}

if (failed > 0) {
  console.error(`Gate falhou (${failed} etapa(s)). Corrija antes do deploy.`);
  process.exit(1);
}

console.log("✓ Gate OK — pronto para deploy.\n");
