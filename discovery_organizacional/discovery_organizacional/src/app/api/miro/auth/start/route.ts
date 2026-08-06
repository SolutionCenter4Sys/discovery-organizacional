/**
 * GET /api/miro/auth/start
 *
 * Inicia o fluxo OAuth do Miro. Gera um `state` HMAC com o user_id atual
 * (assinado pela SESSION_SECRET) e redireciona para a tela de autorização
 * do Miro.
 */
import { NextRequest, NextResponse } from "next/server";
import { createHmac } from "crypto";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import { buildAuthorizeUrl } from "@/lib/miro/oauth";
import { isMiroConfigured } from "@/lib/miro/config";
import { isMiroFeatureEnabled } from "@/lib/miro/feature";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
  if (!isMiroFeatureEnabled()) {
    const redirect = new URL("/integrations/miro", req.url);
    redirect.searchParams.set("error", "disabled");
    return NextResponse.redirect(redirect);
  }
  if (!isMiroConfigured()) {
    return NextResponse.json(
      { error: "Miro OAuth não configurado neste ambiente." },
      { status: 503 }
    );
  }
  const user = await requireAuth(req, { roles: ["admin", "analista"] });
  const secret = process.env.SESSION_SECRET;
  if (!secret) {
    return NextResponse.json(
      { error: "SESSION_SECRET não configurado" },
      { status: 500 }
    );
  }
  const sig = createHmac("sha256", secret).update(user.userId).digest("hex");
  const state = `${user.userId}.${sig}`;
  const url = buildAuthorizeUrl(state);
  return NextResponse.redirect(url);
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
