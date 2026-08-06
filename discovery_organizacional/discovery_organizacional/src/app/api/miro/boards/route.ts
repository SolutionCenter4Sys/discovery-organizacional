/**
 * GET /api/miro/boards
 *
 * Lista boards do usuário autenticado no Miro (passo 2 do picker).
 */
import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import { MiroClient } from "@/lib/miro/client";
import { isMiroFeatureEnabled } from "@/lib/miro/feature";
import { miroFeatureDisabledResponse } from "@/lib/miro/feature-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    if (!isMiroFeatureEnabled()) return miroFeatureDisabledResponse();
    const user = await requireAuth(req, { roles: ["admin", "analista"] });
    const client = await MiroClient.forUser(user.userId);
    if (!client) {
      return NextResponse.json(
        { error: "Miro não conectado. Use /api/miro/auth/start." },
        { status: 401 }
      );
    }
    const boards = await client.listBoards();
    return NextResponse.json(boards);
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
