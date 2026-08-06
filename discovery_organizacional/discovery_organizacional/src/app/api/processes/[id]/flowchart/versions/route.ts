import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import { listFlowchartVersions } from "@/lib/db/flowchart-queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/processes/[id]/flowchart/versions — lista metadados de versões */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(req, { roles: ["admin", "analista"] });
    const { id } = await params;
    const versions = await listFlowchartVersions(id);
    return NextResponse.json(versions);
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
