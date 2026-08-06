import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import { getProcess, upsertResponse } from "@/lib/db/queries";
import { getCurrentFlowchart } from "@/lib/db/flowchart-queries";
import { runAutomationPrefill } from "@/lib/agents/automation-prefill";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/processes/[id]/automation-prefill
 * Executa o agente de pré-preenchimento e salva as respostas com confidence == 'high'.
 * Respostas com confidence 'medium' são retornadas mas NÃO salvas (usuário confirma).
 * Respostas com confidence 'low' são retornadas apenas para informação.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(req, { roles: ["admin", "analista"] });
    const { id } = await params;

    const [process, flowchart] = await Promise.all([
      getProcess(id),
      getCurrentFlowchart(id),
    ]);

    if (!process) {
      return NextResponse.json({ error: "Processo não encontrado" }, { status: 404 });
    }

    if (!flowchart?.mermaid_definition) {
      return NextResponse.json(
        { error: "Processo ainda não tem fluxograma gerado. Gere o fluxo primeiro." },
        { status: 422 }
      );
    }

    const result = await runAutomationPrefill({
      processName: process.process_name,
      mermaidDefinition: flowchart.mermaid_definition,
      systems: flowchart.systems ?? [],
      actors: flowchart.consolidated_input?.actors ?? [],
      consolidatedDescription: flowchart.consolidated_input?.description,
    });

    // Auto-save only high-confidence answers
    const saved: number[] = [];
    for (const answer of result.answers) {
      if (answer.confidence === "high") {
        await upsertResponse({
          process_id: id,
          question_number: answer.questionNumber,
          category: null,
          question_key: answer.questionKey,
          answer: answer.answer,
          score: answer.score,
          observations: `[AI-prefill] ${answer.rationale}`,
          ai_suggested_score: answer.score,
        });
        saved.push(answer.questionNumber);
      }
    }

    return NextResponse.json({
      ...result,
      savedCount: saved.length,
      savedQuestions: saved,
    });
  } catch (e) {
        if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
