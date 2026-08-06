import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import {
  getCurrentFlowchart,
  updateActiveFlowchart,
} from "@/lib/db/flowchart-queries";
import { runExceptionReviewer } from "@/lib/agents/exception-reviewer";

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
        { error: "Fluxograma não inicializado para este processo." },
        { status: 400 }
      );
    }

    if (current.status !== "coherent" && current.status !== "reviewing") {
      return NextResponse.json(
        {
          error: `Estado inválido para gerar revisão: ${current.status}. Esperado 'coherent' ou 'reviewing'.`,
        },
        { status: 400 }
      );
    }

    const reviewForm = await runExceptionReviewer(current.consolidated_input);

    const updated = await updateActiveFlowchart({
      process_id: id,
      status: "reviewing",
      review_form: reviewForm,
    });

    return NextResponse.json(updated);
  } catch (e) {
        if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
