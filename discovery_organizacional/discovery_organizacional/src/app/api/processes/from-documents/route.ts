import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import { createImportNdjsonResponse } from "@/lib/import/import-stream-server";
import { progressToStreamEvent } from "@/lib/import/import-stream-utils";
import {
  runFromDocumentsPipeline,
  type FromDocumentsFileInput,
} from "@/lib/documents/from-documents-pipeline";
import {
  isSemanticDocumentFile,
  resolveSemanticMime,
} from "@/lib/documents/semantic-document-mime";
import { DocumentAnalysisError } from "@/lib/documents/run-document-analysis";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

type FromDocumentsPayload = {
  id: string;
  process_name: string;
  suggested_process_name: string | null;
  documents: Array<{
    file_name: string;
    file_key: string;
    prefill_count: number;
  }>;
  total_prefill_count: number;
};

/**
 * POST /api/processes/from-documents
 * Cria processo, persiste múltiplos documentos e preenche Q11–Q20 via análise IA.
 * FormData: files[] (ou file repetido), name?, campaignId?
 * Query stream=1: NDJSON com progresso síncrono.
 */
export async function POST(req: NextRequest) {
  try {
    const auth = await requireAuth(req, { roles: ["admin", "analista"] });
    const { searchParams } = new URL(req.url);
    const streamProgress = searchParams.get("stream") === "1";

    const formData = await req.formData();
    const name = (formData.get("name") as string | null)?.trim() || "";
    const campaignId = (formData.get("campaignId") as string | null)?.trim() || "";

    const rawFiles = [
      ...formData.getAll("files[]"),
      ...formData.getAll("files"),
      ...formData.getAll("file"),
    ].filter((f): f is File => f instanceof File && f.size > 0);

    if (rawFiles.length === 0) {
      return NextResponse.json(
        { error: "Pelo menos um arquivo é obrigatório" },
        { status: 400 }
      );
    }

    const parsedFiles: FromDocumentsFileInput[] = [];
    for (const file of rawFiles) {
      if (!isSemanticDocumentFile(file)) {
        return NextResponse.json(
          {
            error: `Formato não suportado: ${file.name}. Use PDF, DOCX, TXT ou VTT.`,
            code: "UNSUPPORTED_FORMAT",
          },
          { status: 400 }
        );
      }
      const mimeType = resolveSemanticMime(file);
      if (!mimeType) {
        return NextResponse.json(
          { error: `Não foi possível detectar o tipo de ${file.name}` },
          { status: 400 }
        );
      }
      const buffer = Buffer.from(await file.arrayBuffer());
      parsedFiles.push({ fileName: file.name, buffer, mimeType });
    }

    if (!name && parsedFiles.length === 0) {
      return NextResponse.json(
        { error: "Campo 'name' obrigatório quando nenhum arquivo é enviado" },
        { status: 400 }
      );
    }

    const runPipeline = async (emit?: (event: ReturnType<typeof progressToStreamEvent>) => void) => {
      const result = await runFromDocumentsPipeline({
        files: parsedFiles,
        processName: name || undefined,
        campaignId: campaignId || undefined,
        userId: auth.userId,
        onProgress: emit
          ? (event) => emit(progressToStreamEvent(event))
          : undefined,
      });

      const payload: FromDocumentsPayload = {
        id: result.process.id,
        process_name: result.process.process_name,
        suggested_process_name: result.suggestedProcessName,
        documents: result.files.map((f) => ({
          file_name: f.fileName,
          file_key: f.fileKey,
          prefill_count: f.prefillCount,
        })),
        total_prefill_count: result.totalPrefillCount,
      };

      return payload;
    };

    if (streamProgress) {
      return createImportNdjsonResponse(async (emit) => {
        try {
          const payload = await runPipeline(emit);
          emit({ type: "complete", payload });
        } catch (err) {
          if (err instanceof DocumentAnalysisError) {
            emit({
              type: "error",
              error: err.message,
              code: err.code,
            });
            return;
          }
          throw err;
        }
      });
    }

    const payload = await runPipeline();
    return NextResponse.json(payload, { status: 201 });
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    if (e instanceof DocumentAnalysisError) {
      return NextResponse.json(
        { error: e.message, code: e.code },
        { status: 422 }
      );
    }
    console.error("[from-documents]", e);
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Internal server error" },
      { status: 500 }
    );
  }
}
