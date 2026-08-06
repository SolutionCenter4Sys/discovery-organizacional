import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import {
  getCatalogService,
  softDeleteCatalogService,
  updateCatalogService,
} from "@/lib/db/catalog-services-queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET / PATCH / DELETE /api/catalog/services/[id] */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(req, { roles: ["admin", "analista"] });
    const { id } = await params;
    const data = await getCatalogService(id);
    if (!data) {
      return NextResponse.json({ error: "Não encontrado" }, { status: 404 });
    }
    return NextResponse.json(data);
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth(req, { roles: ["admin", "analista"] });
    const { id } = await params;
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Body inválido" }, { status: 400 });
    }

    const data = await updateCatalogService(
      id,
      {
        area_id: body.area_id,
        tipo_servico: body.tipo_servico,
        nome: body.nome,
        descricao: body.descricao,
        entregavel_valor: body.entregavel_valor,
        custo_tokens: body.custo_tokens,
        complexidade: body.complexidade,
        complexidade_label: body.complexidade_label,
        frases_gatilho: body.frases_gatilho,
        perguntas_qualificacao: body.perguntas_qualificacao,
        parametros: body.parametros,
        entregaveis_totais: body.entregaveis_totais,
        sla_text: body.sla_text,
        sla_valor: body.sla_valor,
        sla_unidade: body.sla_unidade,
        qualification_schema: body.qualification_schema,
        parent_service_id: body.parent_service_id,
        as_group: body.as_group === true,
        ativo: body.ativo,
        system_ids: body.system_ids,
        process_ids: body.process_ids,
      },
      { actorUserId: auth.userId }
    );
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
      message.includes("Área") ||
      message.includes("Complexidade") ||
      message.includes("SLA")
    ) {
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
    const auth = await requireAuth(req, { roles: ["admin", "analista"] });
    const { id } = await params;
    const data = await softDeleteCatalogService(id, {
      actorUserId: auth.userId,
    });
    if (!data) {
      return NextResponse.json({ error: "Não encontrado" }, { status: 404 });
    }
    return NextResponse.json({ ok: true, service: data });
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
