/**
 * PATCH /api/processes/[id]/flowchart/fields
 *
 * Permite editar diretamente campos auxiliares do fluxo da versão ativa
 * (Feature 02.02): descrição, atores, sistemas e gatilhos.
 *
 * Body aceita qualquer subset de:
 *   - description: string
 *   - actors: string[]
 *   - systems: string[]
 *   - triggers: string[]
 *
 * Não cria nova versão (é metadado auxiliar). NÃO altera o JSON do
 * editor visual.
 */
import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import { ensureCatalogSystem } from "@/lib/db/catalog-queries";
import {
  getCurrentFlowchart,
  updateActiveFlowchart,
} from "@/lib/db/flowchart-queries";
import type { ConsolidatedInput } from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface PatchBody {
  description?: string;
  actors?: string[];
  systems?: string[];
  triggers?: string[];
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(req, { roles: ["admin", "analista"] });
    const { id } = await params;
    const body = (await req.json().catch(() => null)) as PatchBody | null;
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Body inválido" }, { status: 400 });
    }

    const current = await getCurrentFlowchart(id);
    if (!current) {
      return NextResponse.json(
        { error: "Fluxograma não inicializado" },
        { status: 400 }
      );
    }

    const nextInput: ConsolidatedInput = {
      ...current.consolidated_input,
    };
    if (typeof body.description === "string") {
      nextInput.description = body.description;
    }
    if (Array.isArray(body.actors)) {
      nextInput.actors = body.actors
        .map((s) => String(s).trim())
        .filter(Boolean);
    }
    if (Array.isArray(body.triggers)) {
      nextInput.triggers = body.triggers
        .map((s) => String(s).trim())
        .filter(Boolean);
    }
    const nextSystems = Array.isArray(body.systems)
      ? body.systems.map((s) => String(s).trim()).filter(Boolean)
      : current.systems;
    if (Array.isArray(body.systems)) {
      nextInput.systems = nextSystems;
      for (const systemName of nextSystems) {
        await ensureCatalogSystem(systemName);
      }
    }

    const updated = await updateActiveFlowchart({
      process_id: id,
      consolidated_input: nextInput,
      systems: nextSystems,
    });
    return NextResponse.json(updated);
  } catch (e) {
        if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
