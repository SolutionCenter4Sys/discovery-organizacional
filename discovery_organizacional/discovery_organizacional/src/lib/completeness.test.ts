import { describe, expect, it } from "vitest";
import { calculateOperationalDocumentCompleteness, calculateInterviewCompleteness } from "./completeness";
import type { QuestionResponse } from "@/types";

function makeResponse(
  questionNumber: number,
  answer: string,
  observations?: string
): QuestionResponse {
  return {
    id: `r-${questionNumber}`,
    process_id: "proc-1",
    question_number: questionNumber,
    question_key: `q${questionNumber}`,
    category: "operational",
    answer,
    score: null,
    ai_suggested_score: null,
    observations: observations ?? null,
    created_at: "",
    updated_at: "",
  };
}

describe("calculateOperationalDocumentCompleteness", () => {
  it("retorna zero quando não há respostas Q11-Q20", () => {
    const result = calculateOperationalDocumentCompleteness([
      makeResponse(5, "resposta"),
    ]);

    expect(result).toEqual({
      total: 10,
      answeredTotal: 0,
      answeredViaDocument: 0,
      answeredOther: 0,
      pending: 10,
    });
  });

  it("conta respostas via documento e de outras fontes", () => {
    const result = calculateOperationalDocumentCompleteness([
      makeResponse(11, "A", "[Via documento: sop.pdf] Confiança: alta"),
      makeResponse(12, "B", "[Via documento: manual.pdf]"),
      makeResponse(13, "C", "Entrevista presencial"),
      makeResponse(14, "D"),
    ]);

    expect(result.answeredTotal).toBe(4);
    expect(result.answeredViaDocument).toBe(2);
    expect(result.answeredOther).toBe(2);
    expect(result.pending).toBe(6);
  });

  it("ignora respostas vazias em Q11-Q20", () => {
    const result = calculateOperationalDocumentCompleteness([
      makeResponse(11, "  "),
      makeResponse(12, "ok", "[Via documento: x.pdf]"),
    ]);

    expect(result.answeredTotal).toBe(1);
    expect(result.answeredViaDocument).toBe(1);
    expect(result.pending).toBe(9);
  });
});

describe("calculateInterviewCompleteness", () => {
  it("conta Q1-Q10 pendentes para entrevista", () => {
    const result = calculateInterviewCompleteness([
      makeResponse(1, "Área X"),
      makeResponse(2, "Sub"),
    ]);

    expect(result.total).toBe(10);
    expect(result.answered).toBe(2);
    expect(result.pending).toBe(8);
    expect(result.pendingNumbers).toContain(3);
  });

  it("retorna zero pendentes quando Q1-Q10 respondidas", () => {
    const responses = Array.from({ length: 10 }, (_, i) =>
      makeResponse(i + 1, `resposta ${i + 1}`)
    );
    const result = calculateInterviewCompleteness(responses);

    expect(result.pending).toBe(0);
    expect(result.answered).toBe(10);
  });
});
