#!/usr/bin/env node
/**
 * Orquestrador de regressão pós-feature.
 * Uso: npm run test:regression
 */
import { spawnSync } from "node:child_process";

const steps = [
  { name: "Unit + Integration (Vitest)", cmd: "npm", args: ["test"] },
  { name: "PDF import regression", cmd: "npm", args: ["run", "test:pdf-regression"] },
  { name: "Protocolo de cobertura UC", cmd: "npx", args: ["vitest", "run", "src/test/regression-protocol.test.ts"] },
];

let failed = 0;

console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
console.log(" Orchestra — Bateria de Regressão");
console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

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

if (process.env.RUN_E2E === "1") {
  process.stdout.write("► E2E Playwright (RUN_E2E=1)... ");
  const e2e = spawnSync("npx", ["playwright", "test"], {
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (e2e.status !== 0) failed++;
}

console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
if (failed > 0) {
  console.error(` Regressão FALHOU (${failed} etapa(s))`);
  process.exit(1);
}
console.log(" Regressão OK ✓");
console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");
