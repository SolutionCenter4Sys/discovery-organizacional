/**
 * PUT / DELETE /api/processes/[id]/flowchart/lanes/[laneId]
 */
import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import {
  deleteFlowLane,
  updateFlowLane,
} from "@/lib/db/flow-lanes-queries";
import type { LaneType } from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface PutBody {
  label?: string;
  order_index?: number;
  height_px?: number;
  lane_type?: LaneType;
  area_id?: string | null;
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; laneId: string }> }
) {
  try {
    await requireAuth(req, { roles: ["admin", "analista"] });
    const { laneId } = await params;
    const body = (await req.json().catch(() => null)) as PutBody | null;
    if (!body) {
      return NextResponse.json({ error: "Body inválido" }, { status: 400 });
    }
    const updated = await updateFlowLane({ id: laneId, ...body });
    if (!updated) {
      return NextResponse.json(
        { error: "Lane não encontrada" },
        { status: 404 }
      );
    }
    return NextResponse.json(updated);
  } catch (e) {
        if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; laneId: string }> }
) {
  try {
    await requireAuth(req, { roles: ["admin", "analista"] });
    const { laneId } = await params;
    const ok = await deleteFlowLane(laneId);
    if (!ok) {
      return NextResponse.json(
        { error: "Lane não encontrada" },
        { status: 404 }
      );
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
        if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
