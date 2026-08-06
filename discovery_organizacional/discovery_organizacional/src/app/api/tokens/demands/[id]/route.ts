import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import {
  TokensModuleDisabledError,
  assertTokensModuleEnabled,
} from "@/lib/tokens/feature";
import { transitionTokensDemand } from "@/lib/db/tokens-queries";
import type { TokensDemandStatus } from "@/types/tokens";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VALID: TokensDemandStatus[] = [
  "criada",
  "priorizada",
  "executada",
  "concluida",
  "cancelada",
];

/** PATCH /api/tokens/demands/[id] — transição de status (nunca bloqueia por saldo) */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    assertTokensModuleEnabled();
    const auth = await requireAuth(req, { roles: ["admin", "analista"] });
    const { id } = await params;
    const body = await req.json().catch(() => null);
    const status = body?.status as TokensDemandStatus | undefined;
    if (!status || !VALID.includes(status)) {
      return NextResponse.json(
        { error: "status inválido" },
        { status: 400 }
      );
    }
    const data = await transitionTokensDemand(id, status, {
      actorUserId: auth.userId,
    });
    return NextResponse.json(data);
  } catch (e) {
    if (e instanceof TokensModuleDisabledError) {
      return NextResponse.json({ error: e.message }, { status: 404 });
    }
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    const message = e instanceof Error ? e.message : String(e);
    if (message.includes("não encontrada")) {
      return NextResponse.json({ error: message }, { status: 404 });
    }
    if (message.includes("Transição") || message.includes("inválid")) {
      return NextResponse.json({ error: message }, { status: 400 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
