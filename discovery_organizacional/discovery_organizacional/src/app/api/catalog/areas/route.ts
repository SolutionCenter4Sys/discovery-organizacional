import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import {
  createCatalogArea,
  listCatalogAreas,
} from "@/lib/db/catalog-queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET / POST /api/catalog/areas */
export async function GET(req: NextRequest) {
  try {
    await requireAuth(req, { roles: ["admin", "analista"] });
    const data = await listCatalogAreas();
    return NextResponse.json(data);
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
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
    const data = await createCatalogArea({
      name,
      code: body?.code ?? null,
      color: body?.color ?? null,
    });
    return NextResponse.json(data, { status: 201 });
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    const message = e instanceof Error ? e.message : String(e);
    if (message.includes("Já existe")) {
      return NextResponse.json({ error: message }, { status: 409 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
