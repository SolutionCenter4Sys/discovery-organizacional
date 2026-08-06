import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import {
  createCatalogResponsible,
  listCatalogResponsibles,
} from "@/lib/db/catalog-queries";
import { isValidUuid } from "@/lib/catalog/catalog-validators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET / POST /api/catalog/responsibles */
export async function GET(req: NextRequest) {
  try {
    await requireAuth(req, { roles: ["admin", "analista"] });
    const areaId = req.nextUrl.searchParams.get("area_id");
    if (areaId && !isValidUuid(areaId)) {
      return NextResponse.json({ error: "area_id inválido" }, { status: 400 });
    }
    const data = await listCatalogResponsibles(undefined, {
      area_id: areaId || undefined,
    });
    return NextResponse.json(data);
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    const message = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAuth(req, { roles: ["admin", "analista"] });
    const body = await req.json().catch(() => null);
    const name = body?.name?.trim();
    if (!name) {
      return NextResponse.json(
        { error: "Nome é obrigatório" },
        { status: 400 }
      );
    }

    if (body?.area_id && !isValidUuid(String(body.area_id))) {
      return NextResponse.json({ error: "area_id inválido" }, { status: 400 });
    }

    const data = await createCatalogResponsible({
      name,
      email: body?.email ?? null,
      area_id: body?.area_id ?? null,
    });
    return NextResponse.json(data, { status: 201 });
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    const message = e instanceof Error ? e.message : String(e);
    if (message.includes("Área não encontrada") || message.includes("inválido")) {
      return NextResponse.json({ error: message }, { status: 400 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
