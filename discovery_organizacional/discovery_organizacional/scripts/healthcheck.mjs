#!/usr/bin/env node
/**
 * HEALTHCHECK do container — sem shell, sem curl.
 * O host Easypanel já entregou rootfs sem /bin/sh; qualquer probe que dependa
 * de shell some junto com o overlay corrompido.
 */
const port = process.env.PORT || "3000";
const url = `http://127.0.0.1:${port}/api/health`;

try {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(4000),
  });
  if (!res.ok) {
    console.error(`[healthcheck] HTTP ${res.status}`);
    process.exit(1);
  }
  process.exit(0);
} catch (err) {
  console.error("[healthcheck]", err instanceof Error ? err.message : err);
  process.exit(1);
}
