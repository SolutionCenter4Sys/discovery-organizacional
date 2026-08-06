import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import { insertDocument } from "@/lib/db/flowchart-queries";
import { storeDocumentFromBuffer } from "@/lib/documents/store-document-from-buffer";
import { resolveSupportedMime } from "@/lib/documents/resolve-supported-mime";
import { runImport } from "@/lib/import/import-engine";
import { createImportNdjsonResponse } from "@/lib/import/import-stream-server";
import { progressToStreamEvent } from "@/lib/import/import-stream-utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const RESPONSE_TRUNCATED_MESSAGE =
  "Diagrama muito denso para extração completa — tente exportar em resolução menor ou dividir o fluxo em partes.";

const DENSE_DIAGRAM_ERROR_FRAGMENT =
  "Diagrama muito denso para extração em uma passagem";

function isResponseTruncatedError(e: unknown): boolean {
  if (
    e instanceof Error &&
    (e.name === "LengthFinishReasonError" ||
      e.message.includes("length limit was reached"))
  ) {
    return true;
  }
  const msg = e instanceof Error ? e.message : String(e);
  return (
    msg.includes(DENSE_DIAGRAM_ERROR_FRAGMENT) ||
    msg.includes("length limit was reached") ||
    msg.includes("RESPONSE_TRUNCATED")
  );
}

function mapImportError(error: string) {
  const truncated = isResponseTruncatedError(error);
  return {
    status: 422 as const,
    code: truncated ? ("RESPONSE_TRUNCATED" as const) : undefined,
    error: truncated ? RESPONSE_TRUNCATED_MESSAGE : error,
  };
}

async function persistSemanticDocument(
  processId: string,
  file: File,
  buffer: Buffer,
  extractedText: string
): Promise<void> {
  const mimeType = resolveSupportedMime(file);
  if (mimeType) {
    await storeDocumentFromBuffer({
      processId,
      fileName: file.name,
      buffer,
      mimeType,
    });
    return;
  }

  await insertDocument({
    process_id: processId,
    file_name: file.name,
    file_url: "",
    extracted_text: extractedText,
  });
}

/**
 * POST /api/processes/[id]/flowchart/upload-document
 * Extrai PDF/TXT/imagem via ImportEngine.
 * Visual: preview sem persist (D-11). Semântico: grava em `documents` (D-09).
 * Query `stream=1`: resposta NDJSON com progresso por etapa.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(req, { roles: ["admin", "analista"] });
    const { id } = await params;
    const streamProgress = new URL(req.url).searchParams.get("stream") === "1";
    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "Arquivo não enviado" }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const mimeType = file.type || "application/octet-stream";

    if (streamProgress) {
      return createImportNdjsonResponse(async (emit) => {
        const result = await runImport({
          buffer,
          mimeType,
          fileName: file.name,
          onProgress: (event) => emit(progressToStreamEvent(event)),
        });

        if (!result.ok) {
          const mapped = mapImportError(result.error);
          emit({
            type: "error",
            error: mapped.error,
            code: mapped.code ?? result.code,
            details: result.details,
          });
          return;
        }

        if (result.pipeline === "semantic") {
          await persistSemanticDocument(id, file, buffer, result.extractedText);

          emit({
            type: "complete",
            payload: {
              ok: true,
              file_name: file.name,
              length: result.extractedText.length,
            },
          });
          return;
        }

        emit({
          type: "complete",
          payload: {
            ok: true,
            preview: true,
            flowchart: {
              reactflow_json: result.json,
              mermaid_definition: result.mermaid,
            },
            warnings: result.warnings,
            importGraph: result.importGraph,
            importMeta: result.importMeta,
          },
        });
      });
    }

    const result = await runImport({
      buffer,
      mimeType,
      fileName: file.name,
    });

    if (!result.ok) {
      const mapped = mapImportError(result.error);
      return NextResponse.json(
        {
          error: mapped.error,
          code: mapped.code ?? result.code,
          details: result.details,
        },
        { status: mapped.status }
      );
    }

    if (result.pipeline === "semantic") {
      await persistSemanticDocument(id, file, buffer, result.extractedText);

      return NextResponse.json({
        ok: true,
        file_name: file.name,
        length: result.extractedText.length,
      });
    }

    return NextResponse.json({
      ok: true,
      preview: true,
      flowchart: {
        reactflow_json: result.json,
        mermaid_definition: result.mermaid,
      },
      warnings: result.warnings,
      importGraph: result.importGraph,
      importMeta: result.importMeta,
    });
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    if (isResponseTruncatedError(e)) {
      return NextResponse.json(
        { error: RESPONSE_TRUNCATED_MESSAGE, code: "RESPONSE_TRUNCATED" },
        { status: 422 }
      );
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
