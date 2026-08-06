import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import { createProcessesBatch } from "@/lib/db/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    await requireAuth(req, { roles: ["admin", "analista"] });
    const { campaignId, processNames } = await req.json() as {
      campaignId: string;
      processNames: string[];
    };
    const data = await createProcessesBatch(campaignId, processNames);
    return NextResponse.json(data, { status: 201 });
  } catch (e) {
        if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
