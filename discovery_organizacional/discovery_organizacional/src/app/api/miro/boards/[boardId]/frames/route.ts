/**
 * GET /api/miro/boards/[boardId]/frames
 *
 * Lista frames de um board (passo 3 do picker).
 */
import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import { MiroClient } from "@/lib/miro/client";
import { isMiroFeatureEnabled } from "@/lib/miro/feature";
import { miroFeatureDisabledResponse } from "@/lib/miro/feature-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ boardId: string }> }
) {
  try {
    if (!isMiroFeatureEnabled()) return miroFeatureDisabledResponse();
    const user = await requireAuth(req, { roles: ["admin", "analista"] });
    const client = await MiroClient.forUser(user.userId);
    if (!client) {
      return NextResponse.json(
        { error: "Miro não conectado" },
        { status: 401 }
      );
    }
    const { boardId } = await params;
    const frames = await client.listFrames(boardId);
    return NextResponse.json(frames);
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
