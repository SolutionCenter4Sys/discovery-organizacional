import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import {
  TokensModuleDisabledError,
  assertTokensModuleEnabled,
} from "@/lib/tokens/feature";
import {
  createTokensDemand,
  listTokensDemands,
} from "@/lib/db/tokens-queries";
import type { TokensDemandStatus } from "@/types/tokens";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function handleError(e: unknown) {
  if (e instanceof TokensModuleDisabledError) {
    return NextResponse.json({ error: e.message }, { status: 404 });
  }
  if (e instanceof AuthError) {
    return NextResponse.json({ error: e.message }, { status: e.status });
  }
  const message = e instanceof Error ? e.message : String(e);
  if (
    message.includes("obrigatório") ||
    message.includes("inválid") ||
    message.includes("Transição")
  ) {
    return NextResponse.json({ error: message }, { status: 400 });
  }
  return NextResponse.json({ error: message }, { status: 500 });
}

/** GET / POST /api/tokens/demands */
export async function GET(req: NextRequest) {
  try {
    assertTokensModuleEnabled();
    await requireAuth(req, { roles: ["admin", "analista"] });
    const sp = req.nextUrl.searchParams;
    const status = sp.get("status") as TokensDemandStatus | null;
    const data = await listTokensDemands({
      status: status || undefined,
      area_id: sp.get("area_id") ?? undefined,
      competencia: sp.get("competencia") ?? undefined,
    });
    return NextResponse.json(data);
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: NextRequest) {
  try {
    assertTokensModuleEnabled();
    const auth = await requireAuth(req, { roles: ["admin", "analista"] });
    const body = await req.json().catch(() => null);
    if (!body?.title || !body?.area_id || !body?.competencia) {
      return NextResponse.json(
        { error: "title, area_id e competencia são obrigatórios" },
        { status: 400 }
      );
    }
    const data = await createTokensDemand(
      {
        title: body.title,
        area_id: body.area_id,
        competencia: body.competencia,
        custo_tokens: Number(body.custo_tokens ?? 0),
        service_id: body.service_id ?? null,
        qualification_answers: body.qualification_answers ?? null,
      },
      { actorUserId: auth.userId }
    );
    return NextResponse.json(data, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
