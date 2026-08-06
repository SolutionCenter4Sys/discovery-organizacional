import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import {
  TokensModuleDisabledError,
  assertTokensModuleEnabled,
} from "@/lib/tokens/feature";
import { listTokensBalances } from "@/lib/db/tokens-queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/tokens/balances */
export async function GET(req: NextRequest) {
  try {
    assertTokensModuleEnabled();
    await requireAuth(req, { roles: ["admin", "analista"] });
    const sp = req.nextUrl.searchParams;
    const data = await listTokensBalances({
      competencia: sp.get("competencia") ?? undefined,
      area_id: sp.get("area_id") ?? undefined,
    });
    return NextResponse.json(data);
  } catch (e) {
    if (e instanceof TokensModuleDisabledError) {
      return NextResponse.json({ error: e.message }, { status: 404 });
    }
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
