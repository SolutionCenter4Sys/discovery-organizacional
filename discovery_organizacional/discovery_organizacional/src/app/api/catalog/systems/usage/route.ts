import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import { listCatalogSystemsWithUsage } from "@/lib/db/catalog-queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/catalog/systems/usage */
export async function GET(req: NextRequest) {
  try {
    await requireAuth(req, { roles: ["admin", "analista"] });
    const data = await listCatalogSystemsWithUsage();
    return NextResponse.json(data);
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
