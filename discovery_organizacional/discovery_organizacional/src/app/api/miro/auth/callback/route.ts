/**
 * GET /api/miro/auth/callback?code=...&state=<userId>.<hmac>
 *
 * Recebe o redirect do Miro, valida o `state` (HMAC), troca o code por
 * access/refresh token e grava em `miro_oauth_tokens`. Redireciona para
 * `/integrations/miro?ok=1` ou `?error=...`.
 */
import { NextRequest, NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "crypto";
import { exchangeCodeForToken, persistMiroToken } from "@/lib/miro/oauth";
import { isMiroFeatureEnabled } from "@/lib/miro/feature";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function validState(state: string | null): string | null {
  if (!state || !state.includes(".")) return null;
  const secret = process.env.SESSION_SECRET;
  if (!secret) return null;
  const [userId, sig] = state.split(".");
  const expected = createHmac("sha256", secret).update(userId).digest("hex");
  try {
    if (
      !timingSafeEqual(Buffer.from(sig, "hex"), Buffer.from(expected, "hex"))
    ) {
      return null;
    }
  } catch {
    return null;
  }
  return userId;
}

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const redirectBase = new URL("/integrations/miro", url.origin);

  if (!isMiroFeatureEnabled()) {
    redirectBase.searchParams.set("error", "disabled");
    return NextResponse.redirect(redirectBase);
  }

  if (!code) {
    redirectBase.searchParams.set("error", "missing_code");
    return NextResponse.redirect(redirectBase);
  }
  const userId = validState(state);
  if (!userId) {
    redirectBase.searchParams.set("error", "invalid_state");
    return NextResponse.redirect(redirectBase);
  }

  try {
    const tokenRaw = await exchangeCodeForToken(code);
    await persistMiroToken({ userId, token: tokenRaw });
    redirectBase.searchParams.set("ok", "1");
    return NextResponse.redirect(redirectBase);
  } catch (err) {
    redirectBase.searchParams.set(
      "error",
      err instanceof Error ? err.message : String(err)
    );
    return NextResponse.redirect(redirectBase);
  }
}
