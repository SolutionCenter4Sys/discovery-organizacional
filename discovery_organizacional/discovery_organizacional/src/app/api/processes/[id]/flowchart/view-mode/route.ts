/**
 * PATCH /api/processes/[id]/flowchart/view-mode
 *
 * Atualiza apenas `layout_mode` da versão ativa (flow / swimlane / mindmap).
 * Não cria nova versão.
 */
import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import { updateActiveFlowchart } from "@/lib/db/flowchart-queries";
import type { LayoutMode } from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VALID: LayoutMode[] = ["flow", "swimlane", "mindmap"];

interface PatchBody {
  layout_mode: LayoutMode;
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(req, { roles: ["admin", "analista"] });
    const { id } = await params;
    const body = (await req.json().catch(() => null)) as PatchBody | null;
    if (!body || !VALID.includes(body.layout_mode)) {
      return NextResponse.json(
        { error: "layout_mode deve ser 'flow' | 'swimlane' | 'mindmap'" },
        { status: 400 }
      );
    }
    const updated = await updateActiveFlowchart({
      process_id: id,
      layout_mode: body.layout_mode,
    });
    return NextResponse.json(updated);
  } catch (e) {
        if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
