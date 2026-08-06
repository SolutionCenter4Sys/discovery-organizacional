/**
 * GET / POST /api/processes/[id]/flowchart/lanes
 */
import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import {
  createFlowLane,
  listFlowLanes,
} from "@/lib/db/flow-lanes-queries";
import { getCurrentFlowchart } from "@/lib/db/flowchart-queries";
import type { LaneType } from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface PostBody {
  label: string;
  area_id?: string | null;
  order_index?: number;
  height_px?: number;
  lane_type?: LaneType;
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(req, { roles: ["admin", "analista"] });
    const { id } = await params;
    const current = await getCurrentFlowchart(id);
    if (!current) return NextResponse.json([]);
    const lanes = await listFlowLanes(current.id);
    return NextResponse.json(lanes);
  } catch (e) {
        if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(req, { roles: ["admin", "analista"] });
    const { id } = await params;
    const body = (await req.json().catch(() => null)) as PostBody | null;
    if (!body?.label?.trim()) {
      return NextResponse.json(
        { error: "Body inválido: 'label' obrigatório." },
        { status: 400 }
      );
    }
    const current = await getCurrentFlowchart(id);
    if (!current) {
      return NextResponse.json(
        { error: "Fluxograma não inicializado." },
        { status: 400 }
      );
    }
    const existing = await listFlowLanes(current.id);
    const created = await createFlowLane({
      flowchart_id: current.id,
      label: body.label.trim(),
      area_id: body.area_id ?? null,
      order_index: body.order_index ?? existing.length,
      height_px: body.height_px,
      lane_type: body.lane_type,
    });
    return NextResponse.json(created, { status: 201 });
  } catch (e) {
        if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
