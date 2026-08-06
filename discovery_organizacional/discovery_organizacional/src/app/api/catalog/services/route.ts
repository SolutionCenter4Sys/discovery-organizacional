import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import {
  createCatalogService,
  listCatalogServices,
  type CatalogServiceListFilters,
} from "@/lib/db/catalog-services-queries";
import type { CatalogServiceComplexity } from "@/types/catalog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET / POST /api/catalog/services */
export async function GET(req: NextRequest) {
  try {
    await requireAuth(req, { roles: ["admin", "analista"] });
    const sp = req.nextUrl.searchParams;
    const filters: CatalogServiceListFilters = {};
    const areaId = sp.get("area_id");
    const tipo = sp.get("tipo_servico");
    const complexidade = sp.get("complexidade");
    const ativo = sp.get("ativo");
    const q = sp.get("q");
    if (areaId) filters.area_id = areaId;
    if (tipo) filters.tipo_servico = tipo;
    if (complexidade === "P" || complexidade === "M" || complexidade === "G") {
      filters.complexidade = complexidade as CatalogServiceComplexity;
    }
    if (ativo === "true") filters.ativo = true;
    if (ativo === "false") filters.ativo = false;
    if (q) filters.q = q;
    const parentId = sp.get("parent_id");
    if (parentId) filters.parent_id = parentId;
    if (sp.get("roots_only") === "true") filters.roots_only = true;

    const data = await listCatalogServices(filters);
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
    const auth = await requireAuth(req, { roles: ["admin", "analista"] });
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Body inválido" }, { status: 400 });
    }

    const data = await createCatalogService(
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
        parent_service_id: body.parent_service_id ?? null,
        as_group: body.as_group === true,
        ativo: body.ativo,
        system_ids: body.system_ids,
        process_ids: body.process_ids,
      },
      { actorUserId: auth.userId }
    );
    return NextResponse.json(data, { status: 201 });
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    const message = e instanceof Error ? e.message : String(e);
    if (
      message.includes("obrigatório") ||
      message.includes("inválid") ||
      message.includes("Área") ||
      message.includes("SLA")
    ) {
      return NextResponse.json({ error: message }, { status: 400 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
