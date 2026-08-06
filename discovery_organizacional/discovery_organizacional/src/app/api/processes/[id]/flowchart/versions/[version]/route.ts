import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import { getFlowchartByVersion } from "@/lib/db/flowchart-queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/processes/[id]/flowchart/versions/[version] — versão completa */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; version: string }> }
) {
  try {
    await requireAuth(req, { roles: ["admin", "analista"] });
    const { id, version: versionParam } = await params;
    const version = Number.parseInt(versionParam, 10);
    if (!Number.isFinite(version) || version < 1) {
      return NextResponse.json({ error: "Versão inválida" }, { status: 400 });
    }

    const data = await getFlowchartByVersion(id, version);
    if (!data) {
      return NextResponse.json({ error: "Versão não encontrada" }, { status: 404 });
    }

    return NextResponse.json(data);
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
