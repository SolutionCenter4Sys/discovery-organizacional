import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import { isTokensModuleEnabled } from "@/lib/tokens/feature";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/tokens/status
 * Sempre 200 — usado pelo client para nav/página sem depender de NEXT_PUBLIC no build.
 */
export async function GET(req: NextRequest) {
  try {
    await requireAuth(req, { roles: ["admin", "analista", "respondente"] });
    return NextResponse.json({ enabled: isTokensModuleEnabled() });
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
