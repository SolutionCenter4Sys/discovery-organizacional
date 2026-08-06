/**
 * POST /api/processes/[id]/flowchart/migrate
 *
 * One-shot: converte `mermaid_definition` legado em `reactflow_json` para a
 * versão ativa. Idempotente: se já houver `reactflow_json`, retorna a versão
 * ativa intacta. Marca `source_type='legacy'` quando aplica.
 */
import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import {
  getCurrentFlowchart,
  updateActiveFlowchart,
} from "@/lib/db/flowchart-queries";
import { mermaidToReactFlow } from "@/lib/flowchart/mermaid-to-reactflow";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(req, { roles: ["admin", "analista"] });
    const { id } = await params;
    const current = await getCurrentFlowchart(id);
    if (!current) {
      return NextResponse.json(
        { error: "Fluxograma não inicializado." },
        { status: 400 }
      );
    }
    if (current.reactflow_json) {
      return NextResponse.json(current);
    }
    if (!current.mermaid_definition) {
      return NextResponse.json(
        {
          error:
            "Versão ativa sem mermaid_definition — nada para migrar. Faça aprovação primeiro.",
        },
        { status: 400 }
      );
    }

    let result;
    try {
      result = mermaidToReactFlow(current.mermaid_definition, {
        defaultSource: "ai-generated",
        aiModel: "gpt-4o",
      });
    } catch (err) {
      return NextResponse.json(
        {
          error: `Falha ao converter Mermaid para React Flow: ${
            err instanceof Error ? err.message : String(err)
          }`,
        },
        { status: 422 }
      );
    }

    const updated = await updateActiveFlowchart({
      process_id: id,
      reactflow_json: result.json,
      source_type: "legacy",
    });
    return NextResponse.json({ flowchart: updated, warnings: result.warnings });
  } catch (e) {
        if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
