/**
 * POST /api/processes/[id]/flowchart/start-blank
 *
 * Bootstrap human-first do fluxograma — cria uma versão `approved` com canvas
 * vazio para que o usuário possa editar imediatamente, sem depender do
 * pipeline de agentes IA.
 *
 * Comportamento:
 *  - Sem versão ativa: cria nova versão `approved` vazia com `source_type='manual'`.
 *  - Versão ativa em `insufficient` / `coherent` / `reviewing` (legado): migra
 *    in-place para `approved` preservando `consolidated_input`, `coherence` e
 *    `review_form` como contexto disponível para o painel "Assistente IA".
 *  - Versão ativa já em `approved`: idempotente, retorna a versão atual.
 *  - Versão ativa em `superseded`: caso de borda — getCurrentFlowchart filtra,
 *    então este caminho não ocorre.
 *
 * Não chama `promoteProcessToMapped` — promoção acontece apenas quando o
 * usuário publica uma versão com conteúdo (ver `publish/route.ts`).
 */
import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import {
  appendFlowchartVersion,
  getCurrentFlowchart,
  updateActiveFlowchart,
} from "@/lib/db/flowchart-queries";
import { migrateReactFlowJson } from "@/lib/flowchart/migrate-reactflow-json";
import type { ConsolidatedInput, ReactFlowJson } from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const EMPTY_REACTFLOW_JSON: ReactFlowJson = migrateReactFlowJson({
  version: 1,
  nodes: [],
  edges: [],
});

const EMPTY_MERMAID = "flowchart LR";

const EMPTY_CONSOLIDATED_INPUT: ConsolidatedInput = {
  description: "",
  systems: [],
  actors: [],
  triggers: [],
  sources: [],
};

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(req, { roles: ["admin", "analista"] });
    const { id } = await params;

    const current = await getCurrentFlowchart(id);

    if (current?.status === "approved") {
      return NextResponse.json(current);
    }

    if (current) {
      const migrated = await updateActiveFlowchart({
        process_id: id,
        status: "approved",
        reactflow_json: current.reactflow_json ?? EMPTY_REACTFLOW_JSON,
        mermaid_definition: current.mermaid_definition ?? EMPTY_MERMAID,
        approved: true,
        source_type: current.source_type ?? "manual",
      });
      return NextResponse.json(migrated);
    }

    const created = await appendFlowchartVersion({
      process_id: id,
      status: "approved",
      consolidated_input: EMPTY_CONSOLIDATED_INPUT,
      coherence: null,
      review_form: null,
      review_answers: null,
      mermaid_definition: EMPTY_MERMAID,
      systems: [],
      approved: true,
      reactflow_json: EMPTY_REACTFLOW_JSON,
      source_type: "manual",
    });

    return NextResponse.json(created, { status: 201 });
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
