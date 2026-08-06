/**
 * GET /api/flowchart/review-stats
 *
 * Devolve, por processo, a contagem de elementos (nós + edges) com
 * `source === 'ai-generated'` no `reactflow_json` ativo. Usado pelo
 * dashboard para destacar processos com conteúdo não revisado
 * (Feature 02.07).
 */
import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import { getFlowchartReviewStats } from "@/lib/db/flowchart-queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await requireAuth(req, { roles: ["admin", "analista"] });
    const stats = await getFlowchartReviewStats();
    return NextResponse.json(stats);
  } catch (e) {
        if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
