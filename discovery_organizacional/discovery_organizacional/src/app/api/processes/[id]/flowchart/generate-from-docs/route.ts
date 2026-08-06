/**
 * POST /api/processes/[id]/flowchart/generate-from-docs
 *
 * Consolida documentos persistidos e executa o pipeline AS-IS existente.
 *
 * Body:
 *  - step: "preview" → Agent 1 (ConsolidatedInput)
 *  - step: "generate" → Agents 2–5 com consolidatedInput confirmado
 */
import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import {
  generateFlowchartFromDocs,
  OverwriteConfirmationRequired,
  previewFlowchartFromDocs,
} from "@/lib/flowchart/generate-from-docs-pipeline";
import type { ConsolidatedInput } from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface GenerateFromDocsBody {
  step?: "preview" | "generate";
  consolidatedInput?: ConsolidatedInput;
  confirmOverwrite?: boolean;
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth(req, { roles: ["admin", "analista"] });
    const { id } = await params;
    const body = (await req.json().catch(() => ({}))) as GenerateFromDocsBody;
    const step = body.step ?? "preview";

    if (step === "preview") {
      const preview = await previewFlowchartFromDocs(id);
      return NextResponse.json({
        step: "preview",
        consolidated_input: preview.consolidated_input,
        documentCount: preview.documentCount,
      });
    }

    if (!body.consolidatedInput?.description?.trim()) {
      return NextResponse.json(
        { error: "consolidatedInput.description é obrigatório para gerar." },
        { status: 400 }
      );
    }

    const preview = await previewFlowchartFromDocs(id);

    const flowchart = await generateFlowchartFromDocs({
      processId: id,
      consolidatedInput: body.consolidatedInput,
      documentCount: preview.documentCount,
      documentTexts: preview.documentTexts,
      confirmOverwrite: body.confirmOverwrite === true,
      userId: auth.userId,
    });

    return NextResponse.json({
      step: "generate",
      flowchart,
    });
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    if (e instanceof OverwriteConfirmationRequired) {
      return NextResponse.json(
        { error: e.message, requiresConfirmation: true },
        { status: 409 }
      );
    }
    const message = e instanceof Error ? e.message : String(e);
    const status = message.includes("Nenhum documento") ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
