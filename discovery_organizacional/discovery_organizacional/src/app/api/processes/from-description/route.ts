import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import { createProcess, upsertResponse } from "@/lib/db/queries";
import { QUESTIONS } from "@/lib/questions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/processes/from-description
 * Cria um processo e armazena a descrição como Q11 (funcionamento do processo),
 * para que a geração do fluxograma possa usar como input ao abrir o processo.
 * Corpo: { name, description, campaignId? }
 */
export async function POST(req: NextRequest) {
  try {
    const auth = await requireAuth(req, { roles: ["admin", "analista"] });
    const body = await req.json() as {
      name: string;
      description: string;
      campaignId?: string;
    };

    if (!body.name?.trim()) {
      return NextResponse.json({ error: "Campo 'name' obrigatório" }, { status: 400 });
    }
    if (!body.description?.trim()) {
      return NextResponse.json({ error: "Campo 'description' obrigatório" }, { status: 400 });
    }

    // 1. Create the process
    const process = await createProcess({
      campaign_id: body.campaignId ?? "",
      process_name: body.name.trim(),
      creation_method: "ai_text",
      process_stage: "created",
      createdByUserId: auth.userId,
    });

    // 2. Store description as Q11 (how the process works) so flowchart generation can use it
    const q11 = QUESTIONS.find((q) => q.number === 11);
    await upsertResponse({
      process_id: process.id,
      question_number: 11,
      category: q11?.category ?? null,
      question_key: q11?.key ?? "process_flow",
      answer: body.description.trim(),
      score: null,
      observations: "Preenchido via criação com IA (from-description)",
      ai_suggested_score: null,
    });

    // 3. Also store process name as Q3 (process_name)
    const q3 = QUESTIONS.find((q) => q.number === 3);
    if (q3) {
      await upsertResponse({
        process_id: process.id,
        question_number: 3,
        category: q3.category ?? null,
        question_key: q3.key,
        answer: body.name.trim(),
        score: null,
        observations: null,
        ai_suggested_score: null,
      });
    }

    return NextResponse.json(process, { status: 201 });
  } catch (e) {
        if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
