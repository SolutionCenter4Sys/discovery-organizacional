/**
 * POST /api/processes/[id]/flowchart/layout
 *
 * Re-roda o layout via dagre na versão ativa e devolve as novas posições.
 * Não cria nova versão (é uma operação cosmética).
 */
import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import {
  getCurrentFlowchart,
  updateActiveFlowchart,
} from "@/lib/db/flowchart-queries";
import {
  applyDagreLayout,
  type LayoutDirection,
} from "@/lib/flowchart/layout-dagre";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface PostBody {
  direction?: LayoutDirection;
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(req, { roles: ["admin", "analista"] });
    const { id } = await params;
    const body = (await req.json().catch(() => ({}))) as PostBody;

    const current = await getCurrentFlowchart(id);
    if (!current?.reactflow_json) {
      return NextResponse.json(
        { error: "Sem reactflow_json na versão ativa para re-layout." },
        { status: 400 }
      );
    }

    const repositioned = applyDagreLayout(
      current.reactflow_json.nodes,
      current.reactflow_json.edges,
      { direction: body.direction ?? "LR" }
    );

    const nextJson = {
      ...current.reactflow_json,
      nodes: repositioned,
    };

    const updated = await updateActiveFlowchart({
      process_id: id,
      reactflow_json: nextJson,
    });
    return NextResponse.json(updated);
  } catch (e) {
        if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
