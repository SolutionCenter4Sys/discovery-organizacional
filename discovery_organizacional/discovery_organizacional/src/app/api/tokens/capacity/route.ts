import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import {
  TokensModuleDisabledError,
  assertTokensModuleEnabled,
} from "@/lib/tokens/feature";
import {
  listTokensCapacity,
  upsertTokensCapacity,
} from "@/lib/db/tokens-queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function handleTokensError(e: unknown) {
  if (e instanceof TokensModuleDisabledError) {
    return NextResponse.json({ error: e.message }, { status: 404 });
  }
  if (e instanceof AuthError) {
    return NextResponse.json({ error: e.message }, { status: e.status });
  }
  const message = e instanceof Error ? e.message : String(e);
  if (message.includes("inválid") || message.includes("obrigatório")) {
    return NextResponse.json({ error: message }, { status: 400 });
  }
  return NextResponse.json({ error: message }, { status: 500 });
}

/** GET / POST /api/tokens/capacity */
export async function GET(req: NextRequest) {
  try {
    assertTokensModuleEnabled();
    await requireAuth(req, { roles: ["admin", "analista"] });
    const sp = req.nextUrl.searchParams;
    const data = await listTokensCapacity({
      competencia: sp.get("competencia") ?? undefined,
      area_id: sp.get("area_id") ?? undefined,
    });
    return NextResponse.json(data);
  } catch (e) {
    return handleTokensError(e);
  }
}

export async function POST(req: NextRequest) {
  try {
    assertTokensModuleEnabled();
    await requireAuth(req, { roles: ["admin", "analista"] });
    const body = await req.json().catch(() => null);
    if (!body?.area_id || !body?.competencia) {
      return NextResponse.json(
        { error: "area_id e competencia são obrigatórios" },
        { status: 400 }
      );
    }
    const data = await upsertTokensCapacity({
      area_id: body.area_id,
      competencia: body.competencia,
      capacity_tokens: Number(body.capacity_tokens ?? 0),
      headcount: body.headcount ?? null,
      notes: body.notes,
    });
    return NextResponse.json(data, { status: 201 });
  } catch (e) {
    return handleTokensError(e);
  }
}
