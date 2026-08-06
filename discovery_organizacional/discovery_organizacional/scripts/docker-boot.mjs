#!/usr/bin/env node
/**
 * Boot de produção sem shell: seed → migrate → server.
 * Evita CMD `sh -c` (falhas de PATH/runc no Easypanel).
 */
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

// Substitui o entrypoint shell (chown volume) — host Easypanel corrompe /usr/bin.
try {
  const storage = process.env.DOCUMENTS_STORAGE_PATH || "/data/documents";
  mkdirSync(path.join(storage, "processes"), { recursive: true });
} catch (err) {
  console.warn(
    "[docker-boot] mkdir storage:",
    err instanceof Error ? err.message : err
  );
}

function run(script) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [script], {
      cwd: root,
      stdio: "inherit",
      env: process.env,
    });
    child.on("error", reject);
    child.on("exit", (code, signal) => {
      if (signal) {
        reject(new Error(`${script} killed by ${signal}`));
        return;
      }
      if (code !== 0) {
        reject(new Error(`${script} exited ${code}`));
        return;
      }
      resolve();
    });
  });
}

try {
  await run("scripts/seed-org-once.mjs");
  await run("scripts/migrate.mjs");
} catch (err) {
  console.error("[docker-boot]", err instanceof Error ? err.message : err);
  process.exit(1);
}

const server = spawn(process.execPath, ["server.js"], {
  cwd: root,
  stdio: "inherit",
  env: process.env,
});
server.on("exit", (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  process.exit(code ?? 1);
});
