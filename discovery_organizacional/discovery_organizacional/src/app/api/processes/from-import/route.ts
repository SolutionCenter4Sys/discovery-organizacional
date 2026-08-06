import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import { createProcess } from "@/lib/db/queries";
import { insertDocument } from "@/lib/db/flowchart-queries";
import { runImport } from "@/lib/import/import-engine";
import { persistVisualImport } from "@/lib/import/persist-visual-import";
import { createImportNdjsonResponse } from "@/lib/import/import-stream-server";
import { toProgressEvent } from "@/lib/import/import-progress";
import { progressToStreamEvent } from "@/lib/import/import-stream-utils";
import type { ImportStreamEvent } from "@/lib/import/import-progress";
import type { ImportEngineErrorDetail } from "@/lib/import/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

type FromImportPayload =
  | {
      id: string;
      ok: true;
      file_name: string;
      length: number;
    }
  | {
      id: string;
      ok: true;
      flowchart: Awaited<ReturnType<typeof persistVisualImport>>["flowchart"];
      warnings: string[];
      importMeta: {
        method: string;
        fileName: string;
        mimeType: string;
        ai_run_id: string;
        layoutSource: string;
        bboxCoverage: number;
      };
    };

/**
 * POST /api/processes/from-import
 * Cria um processo e importa fluxograma existente via ImportEngine.
 * Query `stream=1`: resposta NDJSON com progresso por etapa.
 */
export async function POST(req: NextRequest) {
  try {
    const auth = await requireAuth(req, { roles: ["admin", "analista"] });
    const { searchParams } = new URL(req.url);
    const existingProcessId = searchParams.get("processId");
    const streamProgress = searchParams.get("stream") === "1";

    const formData = await req.formData();
    const name = formData.get("name") as string | null;
    const campaignId = formData.get("campaignId") as string | null;
    const file = formData.get("file") as File | null;

    const processId = existingProcessId ?? null;

    let process;
    if (!processId) {
      if (!name?.trim()) {
        return NextResponse.json({ error: "Campo 'name' obrigatório" }, { status: 400 });
      }
      process = await createProcess({
        campaign_id: campaignId ?? "",
        process_name: name.trim(),
        creation_method: "imported",
        process_stage: "created",
        createdByUserId: auth.userId,
      });
    }

    const finalProcessId = processId ?? process!.id;

    if (!file) {
      const result = process ?? { id: finalProcessId };
      return NextResponse.json(result, { status: 201 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const mimeType = file.type || "application/octet-stream";
    const processRef = process ? { id: process.id } : { id: finalProcessId };

    const runPipeline = async (
      emit?: (event: ImportStreamEvent) => void
    ): Promise<
      | { ok: true; payload: FromImportPayload }
      | { ok: false; error: string; code?: string; details?: ImportEngineErrorDetail[] }
    > => {
      const result = await runImport({
        buffer,
        mimeType,
        fileName: file.name,
        onProgress: (event) => emit?.(progressToStreamEvent(event)),
      });

      if (!result.ok) {
        emit?.({
          type: "error",
          error: result.error,
          code: result.code,
          details: result.details,
        });
        return {
          ok: false,
          error: result.error,
          code: result.code,
          details: result.details,
        };
      }

      if (result.pipeline === "semantic") {
        emit?.(progressToStreamEvent(toProgressEvent("persist")));
        await insertDocument({
          process_id: finalProcessId,
          file_name: file.name,
          file_url: "",
          extracted_text: result.extractedText,
        });
        emit?.(progressToStreamEvent(toProgressEvent("complete")));

        return {
          ok: true,
          payload: {
            ...processRef,
            ok: true,
            file_name: file.name,
            length: result.extractedText.length,
          },
        };
      }

      emit?.(progressToStreamEvent(toProgressEvent("persist")));
      const { flowchart, warnings } = await persistVisualImport({
        processId: finalProcessId,
        userId: auth.userId,
        json: result.json,
        mermaid: result.mermaid,
        warnings: result.warnings,
        fileName: file.name,
        mimeType,
        method: result.importMeta.method,
        layoutSource: result.importMeta.layoutSource,
        bboxCoverage: result.importMeta.bboxCoverage,
        importMeta: { ai_run_id: result.importMeta.ai_run_id },
        annotations: result.importGraph?.annotations ?? [],
      });
      emit?.(progressToStreamEvent(toProgressEvent("complete")));

      return {
        ok: true,
        payload: {
          ...processRef,
          ok: true,
          flowchart,
          warnings,
          importMeta: result.importMeta,
        },
      };
    };

    if (streamProgress) {
      return createImportNdjsonResponse(async (emit) => {
        const outcome = await runPipeline(emit);
        if (outcome.ok) {
          emit({ type: "complete", payload: outcome.payload });
        }
      });
    }

    const outcome = await runPipeline();
    if (!outcome.ok) {
      return NextResponse.json(
        { error: outcome.error, code: outcome.code, details: outcome.details },
        { status: 422 }
      );
    }

    return NextResponse.json(outcome.payload, { status: 201 });
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
