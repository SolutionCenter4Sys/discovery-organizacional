import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import {
  getCurrentFlowchart,
  updateActiveFlowchart,
} from "@/lib/db/flowchart-queries";
import { promoteProcessToMapped } from "@/lib/db/queries";
import { runMermaidGenerator } from "@/lib/agents/mermaid-generator";
import type { ReviewAnswer, ReviewAnswers } from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface ApproveBody {
  answers?: ReviewAnswer[];
  additionalInfo?: string;
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth(req, { roles: ["admin", "analista"] });
    const { id } = await params;
    const body = (await req.json().catch(() => ({}))) as ApproveBody;

    const current = await getCurrentFlowchart(id);

    if (!current) {
      return NextResponse.json(
        { error: "Fluxograma não inicializado." },
        { status: 400 }
      );
    }

    if (current.status !== "reviewing") {
      return NextResponse.json(
        {
          error: `Estado inválido para aprovar: ${current.status}. Esperado 'reviewing'.`,
        },
        { status: 400 }
      );
    }

    if (!current.review_form) {
      return NextResponse.json(
        { error: "Formulário de revisão ausente." },
        { status: 400 }
      );
    }

    const reviewAnswers: ReviewAnswers = {
      answers: sanitizeAnswers(body.answers ?? [], current.review_form.questions.map((q) => q.id)),
      additionalInfo: (body.additionalInfo ?? "").trim(),
    };

    const generated = await runMermaidGenerator({
      consolidatedInput: current.consolidated_input,
      reviewForm: current.review_form,
      reviewAnswers,
    });

    const updated = await updateActiveFlowchart({
      process_id: id,
      status: "approved",
      review_answers: reviewAnswers,
      mermaid_definition: generated.mermaid_definition,
      systems: generated.systems,
      approved: true,
      reactflow_json: generated.reactflow_json,
      source_type: "ai",
    });

    await promoteProcessToMapped(id, auth.userId, "Fluxograma aprovado");

    return NextResponse.json(updated);
  } catch (e) {
        if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}

function sanitizeAnswers(
  answers: ReviewAnswer[],
  validIds: string[]
): ReviewAnswer[] {
  const set = new Set(validIds);
  return answers
    .filter((a) => set.has(a.questionId))
    .map((a) => ({
      questionId: a.questionId,
      optionId: a.optionId,
      customAnswer: a.customAnswer?.trim() || undefined,
      skipped: Boolean(a.skipped),
    }));
}
