import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import {
  deleteCatalogDeliverable,
  updateCatalogDeliverable,
} from "@/lib/db/catalog-deliverables-queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** PATCH / DELETE /api/catalog/services/[id]/deliverables/[deliverableId] */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; deliverableId: string }> }
) {
  try {
    await requireAuth(req, { roles: ["admin", "analista"] });
    const { id, deliverableId } = await params;
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Body inválido" }, { status: 400 });
    }
    const data = await updateCatalogDeliverable(id, deliverableId, {
      nome: body.nome,
      descricao: body.descricao,
      metrica: body.metrica,
      unidade: body.unidade,
      custo_tokens: body.custo_tokens,
      sla_text: body.sla_text,
      sla_valor: body.sla_valor,
      sla_unidade: body.sla_unidade,
      sort_order: body.sort_order,
    });
    if (!data) {
      return NextResponse.json({ error: "Não encontrado" }, { status: 404 });
    }
    return NextResponse.json(data);
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    const message = e instanceof Error ? e.message : String(e);
    if (
      message.includes("obrigatório") ||
      message.includes("inválid") ||
      message.includes("SLA")
    ) {
      return NextResponse.json({ error: message }, { status: 400 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; deliverableId: string }> }
) {
  try {
    await requireAuth(req, { roles: ["admin", "analista"] });
    const { id, deliverableId } = await params;
    const ok = await deleteCatalogDeliverable(id, deliverableId);
    if (!ok) {
      return NextResponse.json({ error: "Não encontrado" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
