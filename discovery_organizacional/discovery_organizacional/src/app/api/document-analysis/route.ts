import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import { assertProcessAccess } from "@/lib/db/process-access";
import { prepareDocumentContent } from "@/lib/document-chunking";
import {
  extractPdfText,
  extractImageFlowchart,
  isImageMimeType,
} from "@/lib/pdf-extract";
import { insertDocument } from "@/lib/db/flowchart-queries";
import { findExactDuplicateDocument } from "@/lib/db/documents-queries";
import { storeDocumentFromBuffer } from "@/lib/documents/store-document-from-buffer";
import { resolveSupportedMime } from "@/lib/documents/resolve-supported-mime";
import { DUPLICATE_DOCUMENT_MESSAGE } from "@/lib/documents/duplicate-upload";
import {
  DocumentAnalysisError,
  runDocumentAnalysis,
} from "@/lib/documents/run-document-analysis";
import {
  getDocumentAnalysisProvider,
} from "@/lib/documents/document-analysis-env";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth(request, { roles: ["admin", "analista", "respondente"] });
    const provider = getDocumentAnalysisProvider();
    if (provider === "openai" && !process.env.OPENAI_API_KEY?.trim()) {
      return NextResponse.json(
        { error: "OpenAI API key not configured" },
        { status: 500 }
      );
    }
    if (provider === "anthropic" && !process.env.ANTHROPIC_API_KEY?.trim()) {
      return NextResponse.json(
        { error: "ANTHROPIC_API_KEY não configurada" },
        { status: 500 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const textContent = formData.get("text") as string | null;
    const processId = (formData.get("process_id") as string | null)?.trim() || null;
    if (processId) {
      await assertProcessAccess(user.userId, processId, user.role);
    }

    let documentText = textContent || "";
    let pdfBase64: string | null = null;
    let extractedForStorage = "";
    const fileName = file?.name || "documento";

    if (file) {
      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      if (processId) {
        const duplicate = await findExactDuplicateDocument(
          processId,
          file.name,
          buffer.length
        );
        if (duplicate) {
          return NextResponse.json(
            { error: DUPLICATE_DOCUMENT_MESSAGE },
            { status: 409 }
          );
        }
      }

      if (isImageMimeType(file.type)) {
        const extracted = await extractImageFlowchart(buffer, file.type, file.name);
        if (extracted.ok) {
          documentText = extracted.text;
          extractedForStorage = extracted.text;
        } else if (extracted.error) {
          return NextResponse.json({ error: extracted.error }, { status: 422 });
        }
      } else if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
        const extracted = await extractPdfText(buffer);
        if (extracted.ok) {
          documentText = extracted.text;
          extractedForStorage = extracted.text;
        }

        if (!documentText.trim()) {
          pdfBase64 = buffer.toString("base64");
        }
      } else {
        documentText = await file.text();
        extractedForStorage = documentText;
      }

      if (processId && extractedForStorage.trim()) {
        try {
          const resolvedMime = resolveSupportedMime({
            type: file.type,
            name: file.name,
          });
          if (resolvedMime) {
            await storeDocumentFromBuffer({
              processId,
              fileName: file.name,
              buffer,
              mimeType: resolvedMime,
            });
          } else if (isImageMimeType(file.type)) {
            await insertDocument({
              process_id: processId,
              file_name: file.name,
              extracted_text: extractedForStorage,
            });
          }
        } catch (err) {
          console.error("[document-analysis] persistência falhou:", err);
        }
      }
    }

    if (!documentText.trim() && !pdfBase64) {
      return NextResponse.json(
        { error: "Nenhum conteúdo para analisar" },
        { status: 400 }
      );
    }

    const preparedText = documentText.trim()
      ? await prepareDocumentContent(documentText, fileName)
      : "";

    const analysis = await runDocumentAnalysis({
      documentText: preparedText,
      fileName,
      pdfBase64,
    });

    return NextResponse.json({ analysis });
  } catch (error: unknown) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof DocumentAnalysisError) {
      const status =
        error.code === "RESPONSE_TRUNCATED"
          ? 422
          : error.code === "OPENAI_QUOTA_EXCEEDED"
            ? 402
            : 400;
      return NextResponse.json({ error: error.message, code: error.code }, { status });
    }
    console.error("Document analysis error:", error);
    const message =
      error instanceof Error ? error.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
