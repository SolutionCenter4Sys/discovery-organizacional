import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import { assertProcessAccess } from "@/lib/db/process-access";
import { saveChatMessage } from "@/lib/db/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth(req, { roles: ["admin", "analista", "respondente"] });
    const body = await req.json();
    await assertProcessAccess(user.userId, body.process_id, user.role);
    await saveChatMessage(body);
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (e) {
        if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
