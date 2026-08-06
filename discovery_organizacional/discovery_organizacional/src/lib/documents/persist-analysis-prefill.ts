import { upsertResponse } from "@/lib/db/queries";
import { QUESTIONS } from "@/lib/questions";
import type { DocumentAnalysisResult } from "@/lib/documents/document-analysis-types";

/**
 * Persiste respostas Q11–Q20 extraídas da análise documental.
 */
export async function persistAnalysisPrefill(
  processId: string,
  fileName: string,
  analysis: DocumentAnalysisResult
): Promise<number> {
  let count = 0;

  for (const ans of analysis.pre_filled_answers ?? []) {
    const q = QUESTIONS.find((qq) => qq.number === ans.questionNumber);
    if (!q) continue;

    await upsertResponse({
      process_id: processId,
      question_number: ans.questionNumber,
      question_key: q.key,
      category: q.category || "",
      answer: ans.answer,
      score: ans.score ?? null,
      ai_suggested_score: ans.score ?? null,
      observations: `[Via documento: ${fileName}] Confiança: ${ans.confidence || "N/A"}`,
    });
    count++;
  }

  return count;
}
