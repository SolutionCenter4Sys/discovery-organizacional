import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import {
  countProcessesUsingSystem,
  deleteCatalogSystem,
  getCatalogSystem,
  updateCatalogSystem,
} from "@/lib/db/catalog-queries";
import { isValidIconKey } from "@/lib/catalog/catalog-validators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** PATCH / DELETE /api/catalog/systems/[id] */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(req, { roles: ["admin", "analista"] });
    const { id } = await params;
    const existing = await getCatalogSystem(id);
    if (!existing) {
      return NextResponse.json({ error: "Não encontrado" }, { status: 404 });
    }

    const body = await req.json().catch(() => null);
    const updates: Record<string, unknown> = {};
    if (body?.name !== undefined) updates.name = body.name;
    if (body?.description !== undefined) updates.description = body.description;
    if (body?.icon_key !== undefined) {
      const iconKey = String(body.icon_key).trim() || "Database";
      if (!isValidIconKey(iconKey)) {
        return NextResponse.json(
          { error: "Ícone inválido. Selecione um ícone da lista." },
          { status: 400 }
        );
      }
      updates.icon_key = iconKey;
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json(
        { error: "Nenhum campo válido para atualizar." },
        { status: 400 }
      );
    }

    const data = await updateCatalogSystem(id, updates);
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
    const existing = await getCatalogSystem(id);
    if (!existing) {
      return NextResponse.json({ error: "Não encontrado" }, { status: 404 });
    }

    const linked = await countProcessesUsingSystem(id);
    if (linked > 0) {
      return NextResponse.json(
        {
          error: `Sistema vinculado a ${linked} processo(s). Remova os vínculos antes de excluir.`,
        },
        { status: 409 }
      );
    }

    await deleteCatalogSystem(id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
