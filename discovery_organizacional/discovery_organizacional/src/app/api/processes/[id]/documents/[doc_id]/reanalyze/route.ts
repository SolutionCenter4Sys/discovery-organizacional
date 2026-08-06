import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import { assertProcessAccess } from "@/lib/db/process-access";
import { getProcessDocumentForReanalyze } from "@/lib/db/documents-queries";
import { runDocumentAnalysis, DocumentAnalysisError } from "@/lib/documents/run-document-analysis";
import { persistAnalysisPrefill } from "@/lib/documents/persist-analysis-prefill";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** POST /api/processes/[id]/documents/[doc_id]/reanalyze — re-análise com extracted_text persistido */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; doc_id: string }> }
) {
  try {
    const { id, doc_id } = await params;
    const user = await requireAuth(req, {
      roles: ["admin", "analista"],
    });
    await assertProcessAccess(user.userId, id, user.role);

    if (!process.env.OPENAI_API_KEY) {
      return NextResponse.json(
        { error: "OpenAI API key not configured" },
        { status: 500 }
      );
    }

    const doc = await getProcessDocumentForReanalyze(id, doc_id);
    if (!doc) {
      return NextResponse.json(
        { error: "Documento sem texto extraído para re-análise" },
        { status: 422 }
      );
    }

    let analysis;
    try {
      analysis = await runDocumentAnalysis({
        documentText: doc.extracted_text,
        fileName: doc.file_name,
      });
    } catch (err) {
      if (err instanceof DocumentAnalysisError) {
        return NextResponse.json({ error: err.message }, { status: 422 });
      }
      throw err;
    }

    const prefillCount = await persistAnalysisPrefill(
      id,
      doc.file_name,
      analysis
    );

    return NextResponse.json({
      file_name: doc.file_name,
      prefill_count: prefillCount,
    });
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
