import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import {
  countProcessesUsingArea,
  deleteCatalogArea,
  getCatalogArea,
  updateCatalogArea,
} from "@/lib/db/catalog-queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** PATCH / DELETE /api/catalog/areas/[id] */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(req, { roles: ["admin", "analista"] });
    const { id } = await params;
    const existing = await getCatalogArea(id);
    if (!existing) {
      return NextResponse.json({ error: "Não encontrado" }, { status: 404 });
    }

    const body = await req.json().catch(() => null);
    const updates: Record<string, unknown> = {};
    if (body?.name !== undefined) updates.name = body.name;
    if (body?.code !== undefined) updates.code = body.code;
    if (body?.color !== undefined) updates.color = body.color;

    if (Object.keys(updates).length === 0) {
      return NextResponse.json(
        { error: "Nenhum campo válido para atualizar." },
        { status: 400 }
      );
    }

    const data = await updateCatalogArea(id, updates);
    if (!data) {
      return NextResponse.json({ error: "Não encontrado" }, { status: 404 });
    }
    return NextResponse.json(data);
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    const message = e instanceof Error ? e.message : String(e);
    if (message.includes("Já existe") || message.includes("obrigatório")) {
      return NextResponse.json({ error: message }, { status: 400 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(req, { roles: ["admin", "analista"] });
    const { id } = await params;
    const existing = await getCatalogArea(id);
    if (!existing) {
      return NextResponse.json({ error: "Não encontrado" }, { status: 404 });
    }

    const linked = await countProcessesUsingArea(id);
    if (linked > 0) {
      return NextResponse.json(
        {
          error: `Não é possível excluir: ${linked} processo(s) vinculado(s) a esta área.`,
        },
        { status: 409 }
      );
    }

    await deleteCatalogArea(id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
