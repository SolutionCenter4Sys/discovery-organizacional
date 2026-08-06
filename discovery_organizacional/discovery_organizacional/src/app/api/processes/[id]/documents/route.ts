import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import { assertProcessAccess } from "@/lib/db/process-access";
import { listProcessDocumentsLibrary } from "@/lib/db/documents-queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/processes/[id]/documents — biblioteca de documentos do processo */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const user = await requireAuth(req, {
      roles: ["admin", "analista", "respondente"],
    });
    await assertProcessAccess(user.userId, id, user.role);
    const data = await listProcessDocumentsLibrary(id);
    return NextResponse.json(data);
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
