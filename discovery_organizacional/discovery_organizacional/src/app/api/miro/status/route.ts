/**
 * GET /api/miro/status
 *
 * Diz se há token vigente do usuário e se a integração está configurada.
 * O picker usa para mostrar o botão "Conectar Miro" ou pular o passo 1.
 */
import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import { isMiroConfigured } from "@/lib/miro/config";
import {
  isMiroFeatureEnabled,
  MIRO_FEATURE_DISABLED_MESSAGE,
} from "@/lib/miro/feature";
import { getValidToken } from "@/lib/miro/oauth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth(req, { roles: ["admin", "analista"] });
    if (!isMiroFeatureEnabled()) {
      return NextResponse.json({
        configured: false,
        authenticated: false,
        disabled: true,
        beta: true,
        message: MIRO_FEATURE_DISABLED_MESSAGE,
      });
    }
    const configured = isMiroConfigured();
    if (!configured) {
      return NextResponse.json({ configured: false, authenticated: false });
    }
    const token = await getValidToken(user.userId);
    return NextResponse.json({
      configured,
      authenticated: Boolean(token),
      teamId: token?.team_id ?? null,
    });
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
