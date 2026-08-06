/**
 * PUT    /api/processes/[id]/flowchart/comments/[commentId]
 * DELETE /api/processes/[id]/flowchart/comments/[commentId]
 *
 * Atualiza ou remove um comentário existente.
 */
import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import {
  deleteFlowComment,
  updateFlowComment,
} from "@/lib/db/flow-comments-queries";
import type { CommentType, FlowReference, SourceAttribution } from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface PutBody {
  text?: string;
  type?: CommentType | null;
  source?: SourceAttribution;
  references_jsonb?: FlowReference[];
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; commentId: string }> }
) {
  try {
    await requireAuth(req, { roles: ["admin", "analista"] });
    const { commentId } = await params;
    const body = (await req.json().catch(() => null)) as PutBody | null;
    if (!body) {
      return NextResponse.json({ error: "Body inválido" }, { status: 400 });
    }
    const updated = await updateFlowComment({
      id: commentId,
      text: body.text,
      type: body.type,
      source: body.source,
      references_jsonb: body.references_jsonb,
    });
    if (!updated) {
      return NextResponse.json(
        { error: "Comentário não encontrado" },
        { status: 404 }
      );
    }
    return NextResponse.json(updated);
  } catch (e) {
        if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; commentId: string }> }
) {
  try {
    await requireAuth(req, { roles: ["admin", "analista"] });
    const { commentId } = await params;
    const ok = await deleteFlowComment(commentId);
    if (!ok) {
      return NextResponse.json(
        { error: "Comentário não encontrado" },
        { status: 404 }
      );
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
        if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
