import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import { createProcess } from "@/lib/db/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/processes/blank
 * Cria um processo vazio com method = manual | imported | ai_text | etc.
 * Corpo: { name, campaignId?, creationMethod? }
 */
export async function POST(req: NextRequest) {
  try {
    const auth = await requireAuth(req, { roles: ["admin", "analista"] });
    const body = await req.json() as {
      name: string;
      campaignId?: string;
      creationMethod?: string;
    };

    if (!body.name?.trim()) {
      return NextResponse.json({ error: "Campo 'name' obrigatório" }, { status: 400 });
    }

    const process = await createProcess({
      campaign_id: body.campaignId ?? "",
      process_name: body.name.trim(),
      creation_method: body.creationMethod ?? "manual",
      process_stage: "created",
      createdByUserId: auth.userId,
    });

    return NextResponse.json(process, { status: 201 });
  } catch (e) {
        if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
