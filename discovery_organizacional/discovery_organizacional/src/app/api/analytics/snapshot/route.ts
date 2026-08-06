import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import { getAnalyticsSnapshot } from "@/lib/analytics/analytics-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/analytics/snapshot */
export async function GET(req: NextRequest) {
  try {
    await requireAuth(req, { roles: ["admin", "analista"] });
    const data = await getAnalyticsSnapshot();
    return NextResponse.json(data);
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
