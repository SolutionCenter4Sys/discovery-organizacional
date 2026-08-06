import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import {
  createCatalogDeliverable,
  listCatalogDeliverables,
  reorderCatalogDeliverables,
} from "@/lib/db/catalog-deliverables-queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET / POST /api/catalog/services/[id]/deliverables */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(req, { roles: ["admin", "analista"] });
    const { id } = await params;
    const data = await listCatalogDeliverables(id);
    return NextResponse.json(data);
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(req, { roles: ["admin", "analista"] });
    const { id } = await params;
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Body inválido" }, { status: 400 });
    }

    if (Array.isArray(body.ordered_ids)) {
      const data = await reorderCatalogDeliverables(id, body.ordered_ids);
      return NextResponse.json(data);
    }

    const data = await createCatalogDeliverable(id, {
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
    return NextResponse.json(data, { status: 201 });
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
