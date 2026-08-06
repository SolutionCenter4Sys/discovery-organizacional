/**
 * POST /api/processes/[id]/flowchart/publish
 *
 * Publica nova versão oficial com descrição obrigatória (changelog).
 */
import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import {
  appendFlowchartVersion,
  deleteFlowchartDraft,
  getCurrentFlowchart,
  StaleGenerationError,
} from "@/lib/db/flowchart-queries";
import { promoteProcessToMapped } from "@/lib/db/queries";
import { reactFlowToMermaid } from "@/lib/flowchart/reactflow-to-mermaid";
import type { ReactFlowJson } from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface PostBody {
  reactflow_json: ReactFlowJson;
  systems?: string[];
  version_change_note: string;
  expected_generation?: number;
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth(req, { roles: ["admin", "analista"] });
    const { id } = await params;
    const body = (await req.json().catch(() => null)) as PostBody | null;

    if (!body?.reactflow_json) {
      return NextResponse.json(
        { error: "Body inválido: reactflow_json obrigatório." },
        { status: 400 }
      );
    }

    const note = body.version_change_note?.trim() ?? "";
    if (note.length < 10) {
      return NextResponse.json(
        { error: "Descrição obrigatória (mínimo 10 caracteres)" },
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

    if (
      body.expected_generation !== undefined &&
      body.expected_generation !== current.edit_generation
    ) {
      throw new StaleGenerationError(current);
    }

    const mermaid = reactFlowToMermaid(body.reactflow_json);
    const systems = body.systems ?? current.systems;
    const auditPreview = note.slice(0, 80);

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
      version_change_note: note,
      published_by: auth.userId,
    });

    await deleteFlowchartDraft(id);
    await promoteProcessToMapped(
      id,
      auth.userId,
      `Versão publicada: ${auditPreview}`
    );

    return NextResponse.json(next, { status: 201 });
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
