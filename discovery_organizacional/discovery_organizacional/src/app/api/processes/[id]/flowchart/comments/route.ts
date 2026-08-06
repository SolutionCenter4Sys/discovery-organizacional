/**
 * GET /api/processes/[id]/flowchart/comments
 * POST /api/processes/[id]/flowchart/comments
 *
 * Listagem e criação de comentários em nós do fluxograma ativo.
 */
import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import {
  createFlowComment,
  listFlowComments,
} from "@/lib/db/flow-comments-queries";
import { getCurrentFlowchart } from "@/lib/db/flowchart-queries";
import type { CommentType, FlowReference, SourceAttribution } from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface PostBody {
  node_id?: string | null;
  text: string;
  type?: CommentType | null;
  source?: SourceAttribution;
  references_jsonb?: FlowReference[];
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(req, { roles: ["admin", "analista"] });
    const { id } = await params;
    const current = await getCurrentFlowchart(id);
    if (!current) return NextResponse.json([]);
    const comments = await listFlowComments(current.id);
    return NextResponse.json(comments);
  } catch (e) {
        if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(req, { roles: ["admin", "analista"] });
    const { id } = await params;
    const body = (await req.json().catch(() => null)) as PostBody | null;
    if (!body || typeof body.text !== "string" || !body.text.trim()) {
      return NextResponse.json(
        { error: "Body inválido: 'text' obrigatório." },
        { status: 400 }
      );
    }
    const current = await getCurrentFlowchart(id);
    if (!current) {
      return NextResponse.json(
        { error: "Fluxograma não inicializado." },
        { status: 400 }
      );
    }
    const created = await createFlowComment({
      flowchart_id: current.id,
      node_id: body.node_id ?? null,
      text: body.text.trim(),
      type: body.type ?? null,
      source: body.source ?? "human",
      references_jsonb: body.references_jsonb ?? [],
    });
    return NextResponse.json(created, { status: 201 });
  } catch (e) {
        if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
