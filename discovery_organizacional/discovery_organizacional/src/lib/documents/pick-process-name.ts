import type { DocumentAnalysisResult } from "@/lib/documents/document-analysis-types";

const CONFIDENCE_WEIGHT: Record<string, number> = {
  high: 3,
  medium: 2,
  low: 1,
};

function analysisConfidenceScore(analysis: DocumentAnalysisResult): number {
  const answers = analysis.pre_filled_answers ?? [];
  if (answers.length === 0) return 0;
  return answers.reduce(
    (sum, ans) => sum + (CONFIDENCE_WEIGHT[ans.confidence] ?? 1),
    0
  );
}

/**
 * Escolhe process_name do documento com maior confiança média nas respostas.
 * Fallback: primeiro process_name não vazio.
 */
export function pickBestProcessName(
  analyses: DocumentAnalysisResult[]
): string | null {
  let best: { name: string; score: number } | null = null;

  for (const analysis of analyses) {
    const name = analysis.process_name?.trim();
    if (!name) continue;
    const score = analysisConfidenceScore(analysis);
    if (!best || score > best.score) {
      best = { name, score };
    }
  }

  if (best) return best.name;

  for (const analysis of analyses) {
    const name = analysis.process_name?.trim();
    if (name) return name;
  }

  return null;
}
