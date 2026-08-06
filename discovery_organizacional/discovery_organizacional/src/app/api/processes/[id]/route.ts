import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import { assertProcessAccess } from "@/lib/db/process-access";
import {
  ALLOWED_PROCESS_COLUMNS,
  getCampaign,
  getProcess,
  pickAllowedUpdates,
  updateProcess,
  deleteProcess,
} from "@/lib/db/queries";
import type { Process } from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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
    const data = await getProcess(id);
    if (!data) return NextResponse.json({ error: "Não encontrado" }, { status: 404 });
    return NextResponse.json(data);
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(req, { roles: ["admin", "analista"] });
    const { id } = await params;
    const body = await req.json().catch(() => null);
    const sanitized = pickAllowedUpdates(body, ALLOWED_PROCESS_COLUMNS);
    if (Object.keys(sanitized).length === 0) {
      return NextResponse.json(
        { error: "Nenhum campo válido para atualizar." },
        { status: 400 }
      );
    }
    if (sanitized.campaign_id !== undefined) {
      const cid = sanitized.campaign_id as string | null;
      if (cid) {
        const campaign = await getCampaign(cid);
        if (campaign) {
          sanitized.area_name = campaign.name;
        }
      } else {
        sanitized.area_name = "";
      }
    }
    const data = await updateProcess(id, sanitized as Partial<Process>);
    return NextResponse.json(data);
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(req, { roles: ["admin", "analista"] });
    const { id } = await params;
    await deleteProcess(id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
