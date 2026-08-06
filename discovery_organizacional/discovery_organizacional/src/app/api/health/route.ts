/**
 * GET /api/health — readiness público (sem auth).
 *
 * Consumido pelo HEALTHCHECK do container e pelo verify de deploy.
 * Deve continuar respondendo mesmo com sessão inválida: é o único sinal
 * confiável de que o processo Node subiu e alcança o banco.
 */
import { NextResponse } from "next/server";
import { pool } from "@/lib/db/pool";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const startedAt = Date.now();

  try {
    await pool.query("SELECT 1");
    return NextResponse.json({
      status: "ok",
      db: "up",
      appEnv: process.env.APP_ENV ?? null,
      latencyMs: Date.now() - startedAt,
    });
  } catch (err) {
    console.error("[health] falha no check de banco", err);
    return NextResponse.json(
      {
        status: "degraded",
        db: "down",
        appEnv: process.env.APP_ENV ?? null,
        latencyMs: Date.now() - startedAt,
      },
      { status: 503 }
    );
  }
}
