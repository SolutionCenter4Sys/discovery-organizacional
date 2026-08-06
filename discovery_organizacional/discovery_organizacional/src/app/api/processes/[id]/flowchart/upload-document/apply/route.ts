import { NextRequest, NextResponse } from "next/server";
import { DEFAULT_AI_MODEL } from "@/lib/agents/ai-run";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import { migrateReactFlowJson } from "@/lib/flowchart/migrate-reactflow-json";
import { reactFlowToMermaid } from "@/lib/flowchart/reactflow-to-mermaid";
import { validateTopology } from "@/lib/import/fidelity/validate-topology";
import { graphToReactFlow } from "@/lib/import/normalize/graph-to-reactflow";
import { persistVisualImport } from "@/lib/import/persist-visual-import";
import type { ImportGraph, LayoutSource } from "@/lib/import/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

interface ApplyBody {
  importGraph: ImportGraph;
  fileName: string;
  importMeta: {
    method?: ImportGraph["method"];
    mimeType: string;
    ai_run_id: string;
    layoutSource?: LayoutSource;
    bboxCoverage?: number;
  };
}

function isValidImportGraph(value: unknown): value is ImportGraph {
  if (!value || typeof value !== "object") return false;
  const graph = value as ImportGraph;
  return Array.isArray(graph.nodes) && Array.isArray(graph.edges);
}

/**
 * POST /api/processes/[id]/flowchart/upload-document/apply
 * Confirma importação visual após preview — re-valida topologia e persiste (D-14, VAL-03).
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth(req, { roles: ["admin", "analista"] });
    const { id } = await params;
    const body = (await req.json().catch(() => null)) as ApplyBody | null;

    if (!body?.importGraph || !isValidImportGraph(body.importGraph)) {
      return NextResponse.json(
        { error: "Body inválido: importGraph com nodes e edges obrigatório." },
        { status: 400 }
      );
    }

    if (!body.fileName?.trim()) {
      return NextResponse.json(
        { error: "Body inválido: fileName obrigatório." },
        { status: 400 }
      );
    }

    if (!body.importMeta?.ai_run_id?.trim() || !body.importMeta?.mimeType?.trim()) {
      return NextResponse.json(
        { error: "Body inválido: importMeta (ai_run_id, mimeType) obrigatório." },
        { status: 400 }
      );
    }

    const topology = validateTopology(body.importGraph);

    const {
      json,
      warnings: normalizeWarnings,
      layoutSource,
      bboxCoverage,
    } = graphToReactFlow(body.importGraph, {
      aiRunId: body.importMeta.ai_run_id,
      aiModel: DEFAULT_AI_MODEL,
    });

    const mermaid = reactFlowToMermaid(json);
    const method =
      body.importMeta.method ?? body.importGraph.method ?? "vision";
    const warnings = [
      ...(body.importGraph.warnings ?? []),
      ...topology.warnings.map((w) => w.message),
      ...normalizeWarnings,
    ];

    const migratedJson = migrateReactFlowJson(json);

    const { flowchart, warnings: persistedWarnings } = await persistVisualImport({
      processId: id,
      userId: auth.userId,
      json: migratedJson,
      mermaid,
      warnings,
      fileName: body.fileName.trim(),
      mimeType: body.importMeta.mimeType,
      method,
      layoutSource,
      bboxCoverage,
      importMeta: { ai_run_id: body.importMeta.ai_run_id },
      annotations: body.importGraph.annotations ?? [],
    });

    return NextResponse.json(
      {
        ok: true,
        flowchart,
        warnings: persistedWarnings,
        importMeta: {
          ...body.importMeta,
          layoutSource,
          bboxCoverage,
        },
      },
      { status: 201 }
    );
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
