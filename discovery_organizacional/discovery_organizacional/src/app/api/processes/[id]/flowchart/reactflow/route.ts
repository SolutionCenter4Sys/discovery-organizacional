/**
 * PUT /api/processes/[id]/flowchart/reactflow
 *
 * Persiste edições do editor React Flow (Feature 02.01).
 *
 * - Modo auto-save (default): atualiza in-place o `reactflow_json` da versão
 *   ativa, sem versionar. **Reservado/legado** — o editor normal usa rascunho
 *   local + POST /publish; não chamar durante edição cotidiana.
 * - Modo create version (`?createVersion=true`): cria uma nova versão
 *   `approved`, marca a anterior como `superseded`. Usado quando o usuário
 *   faz uma alteração "consolidada" (ex.: clica em "Salvar como nova versão").
 *
 * O Mermaid derivado é re-gerado via `reactFlowToMermaid` e gravado em
 * `mermaid_definition` para manter `export .mmd`, Agent 4 e visualização
 * legada funcionando.
 */
import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import {
  appendFlowchartVersion,
  getCurrentFlowchart,
  StaleGenerationError,
  updateActiveFlowchart,
} from "@/lib/db/flowchart-queries";
import { promoteProcessToMapped } from "@/lib/db/queries";
import { reactFlowToMermaid } from "@/lib/flowchart/reactflow-to-mermaid";
import type { ReactFlowJson } from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface PutBody {
  reactflow_json: ReactFlowJson;
  systems?: string[];
  expected_generation?: number;
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth(req, { roles: ["admin", "analista"] });
    const { id } = await params;
    const url = new URL(req.url);
    const createVersion = url.searchParams.get("createVersion") === "true";

    const body = (await req.json().catch(() => null)) as PutBody | null;
    if (!body?.reactflow_json) {
      return NextResponse.json(
        { error: "Body inválido: reactflow_json obrigatório." },
        { status: 400 }
      );
    }

    const current = await getCurrentFlowchart(id);
    if (!current) {
      return NextResponse.json(
        { error: "Fluxograma não inicializado para este processo." },
        { status: 400 }
      );
    }

    const mermaid = reactFlowToMermaid(body.reactflow_json);
    const systems = body.systems ?? current.systems;

    if (createVersion) {
      const next = await appendFlowchartVersion({
        process_id: id,
        status: "approved",
        consolidated_input: current.consolidated_input,
        coherence: current.coherence,
        review_form: current.review_form,
        review_answers: current.review_answers,
        mermaid_definition: mermaid,
        systems,
        approved: true,
        reactflow_json: body.reactflow_json,
        source_type: "manual",
        layout_mode: current.layout_mode,
      });
      await promoteProcessToMapped(
        id,
        auth.userId,
        "Nova versão do fluxograma salva"
      );
      return NextResponse.json(next);
    }

    const updated = await updateActiveFlowchart({
      process_id: id,
      reactflow_json: body.reactflow_json,
      mermaid_definition: mermaid,
      systems,
      expected_generation: body.expected_generation,
    });
    return NextResponse.json(updated);
  } catch (e) {
    if (e instanceof StaleGenerationError) {
      return NextResponse.json(
        {
          error: "Conflito de versão",
          current_generation: e.currentGeneration,
          reactflow_json: e.currentFlowchart.reactflow_json,
        },
        { status: 409 }
      );
    }
        if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
