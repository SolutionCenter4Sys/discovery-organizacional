/**
 * POST /api/processes/[id]/flowchart/import-miro
 *
 * Importa um frame do Miro e cria uma NOVA versão `approved` do fluxograma.
 * Body: { boardId, frameId, applyAutoLayout?: boolean }
 *
 * O conteúdo é marcado `source_type='miro'`, com `source_ref` contendo
 * { boardId, frameId, importedAt, boardTitle?, frameTitle? }.
 */
import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import { MiroClient } from "@/lib/miro/client";
import { normalizeMiroFrame } from "@/lib/miro/normalizer";
import { isMiroFeatureEnabled } from "@/lib/miro/feature";
import { miroFeatureDisabledResponse } from "@/lib/miro/feature-guard";
import { newAiRun } from "@/lib/agents/ai-run";
import { migrateReactFlowJson } from "@/lib/flowchart/migrate-reactflow-json";
import { reactFlowToMermaid } from "@/lib/flowchart/reactflow-to-mermaid";
import {
  appendFlowchartVersion,
  getCurrentFlowchart,
} from "@/lib/db/flowchart-queries";
import { promoteProcessToMapped } from "@/lib/db/queries";
import { resolveImportedConsolidated } from "@/lib/import/consolidate-imported-flow";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface Body {
  boardId: string;
  frameId: string;
  applyAutoLayout?: boolean;
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!isMiroFeatureEnabled()) return miroFeatureDisabledResponse();
    const user = await requireAuth(req, { roles: ["admin", "analista"] });
    const { id } = await params;
    const body = (await req.json().catch(() => null)) as Body | null;
    if (!body?.boardId || !body.frameId) {
      return NextResponse.json(
        { error: "Body inválido: boardId e frameId obrigatórios." },
        { status: 400 }
      );
    }

    const client = await MiroClient.forUser(user.userId);
    if (!client) {
      return NextResponse.json(
        { error: "Miro não conectado" },
        { status: 401 }
      );
    }

    const [items, connectors, board, frames] = await Promise.all([
      client.listItemsInFrame(body.boardId, body.frameId),
      client.listConnectors(body.boardId),
      client.getBoard(body.boardId).catch(() => null),
      client.listFrames(body.boardId).catch(() => []),
    ]);

    const frameTitle =
      frames.find((f) => f.id === body.frameId)?.title ?? null;

    const run = newAiRun("miro");
    const applyAutoLayout = body.applyAutoLayout ?? true;
    const normalized = normalizeMiroFrame({
      items,
      connectors,
      boardId: body.boardId,
      frameId: body.frameId,
      options: {
        applyAutoLayout,
        aiRunId: run.ai_run_id,
      },
    });
    const { json, warnings, layoutSource, bboxCoverage } = normalized;

    const mermaid = reactFlowToMermaid(json);

    const current = await getCurrentFlowchart(id);
    const miroSourceLabel =
      frameTitle && frameTitle !== "Frame sem título"
        ? `Miro — ${frameTitle}`
        : `Miro frame ${body.frameId} (board ${body.boardId})`;

    const consolidated = await resolveImportedConsolidated({
      current: current?.consolidated_input,
      json,
      mermaid,
      sourceLabel: miroSourceLabel,
      sourceKind: "miro",
    });

    const next = await appendFlowchartVersion({
      process_id: id,
      status: "approved",
      consolidated_input: consolidated,
      coherence: current?.coherence ?? null,
      review_form: current?.review_form ?? null,
      review_answers: current?.review_answers ?? null,
      mermaid_definition: mermaid,
      systems:
        consolidated.systems.length > 0
          ? consolidated.systems
          : (current?.systems ?? []),
      approved: true,
      reactflow_json: migrateReactFlowJson(json),
      source_type: "miro",
      source_ref: {
        boardId: body.boardId,
        frameId: body.frameId,
        importedAt: new Date().toISOString(),
        layoutSource,
        bboxCoverage,
        ...(board?.name ? { boardTitle: board.name } : {}),
        ...(frameTitle && frameTitle !== "Frame sem título"
          ? { frameTitle }
          : {}),
      },
      imported_at: new Date().toISOString(),
    });

    await promoteProcessToMapped(id, user.userId, "Fluxograma aprovado");

    return NextResponse.json({
      flowchart: next,
      warnings,
      importMeta: { layoutSource, bboxCoverage },
    });
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
