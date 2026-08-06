import { describe, expect, it } from "vitest";
import { pickBestProcessName } from "./pick-process-name";
import type { DocumentAnalysisResult } from "./document-analysis-types";

describe("pickBestProcessName", () => {
  it("prefere process_name do documento com maior confiança nas respostas", () => {
    const analyses: DocumentAnalysisResult[] = [
      {
        process_name: "Processo A",
        pre_filled_answers: [
          { questionNumber: 11, answer: "x", score: null, confidence: "low" },
        ],
      },
      {
        process_name: "Processo B",
        pre_filled_answers: [
          { questionNumber: 11, answer: "y", score: null, confidence: "high" },
          { questionNumber: 12, answer: "z", score: null, confidence: "high" },
        ],
      },
    ];
    expect(pickBestProcessName(analyses)).toBe("Processo B");
  });

  it("retorna null quando nenhum process_name", () => {
    expect(pickBestProcessName([{ pre_filled_answers: [] }])).toBeNull();
  });
});
