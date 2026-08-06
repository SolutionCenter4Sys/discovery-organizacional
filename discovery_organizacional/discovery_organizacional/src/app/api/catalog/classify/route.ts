import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import { classifyCatalogRequest } from "@/lib/catalog/classify-request";
import type { CatalogServiceComplexity } from "@/types/catalog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST /api/catalog/classify */
export async function POST(req: NextRequest) {
  try {
    const auth = await requireAuth(req, { roles: ["admin", "analista"] });
    const body = await req.json().catch(() => null);
    const utterance = body?.utterance?.trim();
    if (!utterance) {
      return NextResponse.json(
        { error: "utterance é obrigatório" },
        { status: 400 }
      );
    }

    let complexidade: CatalogServiceComplexity | undefined;
    if (
      body?.complexidade === "P" ||
      body?.complexidade === "M" ||
      body?.complexidade === "G"
    ) {
      complexidade = body.complexidade;
    }

    const result = await classifyCatalogRequest({
      utterance,
      area_id: body?.area_id,
      complexidade,
      top_k: typeof body?.top_k === "number" ? body.top_k : undefined,
      actorUserId: auth.userId,
    });

    return NextResponse.json(result);
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    console.error("[catalog/classify]", e);
    return NextResponse.json(
      { error: e instanceof Error ? e.message : String(e) },
      { status: 500 }
    );
  }
}
