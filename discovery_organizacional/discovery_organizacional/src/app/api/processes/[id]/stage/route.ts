import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import { updateProcessStage, getStageHistory, StageTransitionError } from "@/lib/db/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth(req, { roles: ["admin", "analista"] });
    const { id } = await params;
    const body = await req.json() as {
      stage: string;
      note?: string;
      allowSkip?: boolean;
    };

    if (!body.stage) {
      return NextResponse.json({ error: "Campo 'stage' obrigatório" }, { status: 400 });
    }

    const updated = await updateProcessStage(
      id,
      body.stage,
      auth.userId,
      body.note ?? null,
      body.allowSkip ?? false
    );

    return NextResponse.json(updated);
  } catch (e) {
    if (e instanceof StageTransitionError) {
      return NextResponse.json({ error: e.message }, { status: 422 });
    }
        if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(req, { roles: ["admin", "analista"] });
    const { id } = await params;
    const history = await getStageHistory(id);
    return NextResponse.json(history);
  } catch (e) {
        if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
