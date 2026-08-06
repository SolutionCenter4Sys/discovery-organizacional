import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import {
  appendFlowchartVersion,
  getCurrentFlowchart,
  getProcessDocuments,
  getResponseAnswer,
  updateActiveFlowchart,
} from "@/lib/db/flowchart-queries";
import { runInputValidator } from "@/lib/agents/input-validator";
import { runCoherenceValidator } from "@/lib/agents/coherence-validator";
import type { RawInputBundle } from "@/lib/agents/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface ValidateInputBody {
  /** Texto livre adicional fornecido pelo usuário (de cima da tela). */
  freeformInputs?: string[];
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(req, { roles: ["admin", "analista"] });
    const { id } = await params;
    const body = (await req.json().catch(() => ({}))) as ValidateInputBody;

    const [q11, q12, q20, docs] = await Promise.all([
      getResponseAnswer(id, 11),
      getResponseAnswer(id, 12),
      getResponseAnswer(id, 20),
      getProcessDocuments(id),
    ]);

    const existing = await getCurrentFlowchart(id);
    const prevFreeform = (
      (existing?.consolidated_input?.sources ?? [])
        .filter((s) => s.kind === "freeform")
        .map((s) => s.label)
    );

    const raw: RawInputBundle = {
      q11Description: q11 ?? undefined,
      q12PainPoints: q12 ?? undefined,
      q20Exceptions: q20 ?? undefined,
      documentTexts: docs.map((d) => ({
        fileName: d.file_name,
        extractedText: d.extracted_text,
      })),
      // Mantemos os textos livres anteriores + os novos.
      freeformInputs: [
        ...prevFreeform.map((label) => `Texto anterior: ${label}`).filter(Boolean),
        ...(body.freeformInputs ?? []).filter((t) => t.trim()),
      ],
    };

    const hasAnyInput =
      raw.q11Description ||
      raw.q12PainPoints ||
      raw.q20Exceptions ||
      raw.documentTexts.length > 0 ||
      raw.freeformInputs.length > 0;

    if (!hasAnyInput) {
      const empty = {
        process_id: id,
        status: "insufficient" as const,
        consolidated_input: {
          description: "",
          systems: [],
          actors: [],
          triggers: [],
          sources: [],
        },
        coherence: {
          coherent: false,
          missingAspects: [
            {
              aspect: "Descrição do processo",
              severity: "critical" as const,
              questionToUser:
                "Descreva como o processo funciona, do início ao fim, em pelo menos 3 frases.",
            },
          ],
          confidence: 0,
          rationale: "Nenhuma fonte de informação foi fornecida.",
        },
        review_form: null,
        review_answers: null,
        mermaid_definition: null,
        systems: [],
      };
      const result = existing
        ? await updateActiveFlowchart(empty)
        : await appendFlowchartVersion(empty);
      return NextResponse.json(result);
    }

    const consolidated = await runInputValidator(raw);
    const coherence = await runCoherenceValidator(consolidated);

    const nextStatus = coherence.coherent ? "coherent" : "insufficient";

    const payload = {
      process_id: id,
      status: nextStatus as "coherent" | "insufficient",
      consolidated_input: consolidated,
      coherence,
      // Mudou o input: invalidamos formulário e respostas anteriores
      review_form: null,
      review_answers: null,
      // Preservamos mermaid_definition e reactflow_json da versão anterior
      // para que o editor continue mostrando o conteúdo manual durante a
      // análise IA. Eles só são substituídos no `approve` final.
      mermaid_definition: existing?.mermaid_definition ?? null,
      reactflow_json: existing?.reactflow_json ?? null,
      systems: consolidated.systems,
      source_type: existing?.source_type,
    };

    const result =
      !existing || existing.status === "approved" || existing.status === "reviewing"
        ? await appendFlowchartVersion(payload)
        : await updateActiveFlowchart(payload);

    return NextResponse.json(result);
  } catch (e) {
        if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
