/**
 * GET / PUT /api/processes/[id]/flowchart/draft
 *
 * Rascunho compartilhável de edição — não altera a versão oficial.
 */
import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import {
  getFlowchartDraft,
  upsertFlowchartDraft,
} from "@/lib/db/flowchart-queries";
import type { ReactFlowJson } from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface PutBody {
  reactflow_json: ReactFlowJson;
  systems?: string[];
  shared?: boolean;
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(req, { roles: ["admin", "analista"] });
    const { id } = await params;
    const draft = await getFlowchartDraft(id);
    return NextResponse.json({ draft });
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth(req, { roles: ["admin", "analista"] });
    const { id } = await params;
    const body = (await req.json().catch(() => null)) as PutBody | null;

    if (!body?.reactflow_json) {
      return NextResponse.json(
        { error: "Body inválido: reactflow_json obrigatório." },
        { status: 400 }
      );
    }

    const draft = await upsertFlowchartDraft({
      process_id: id,
      reactflow_json: body.reactflow_json,
      systems: body.systems,
      shared: body.shared ?? false,
      updated_by: auth.userId,
    });

    return NextResponse.json(draft);
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
