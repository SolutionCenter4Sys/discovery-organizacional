import { QUESTIONS } from "./questions";
import type { QuestionResponse } from "@/types";
import { isDocumentOriginObservation } from "./document-origin";

const TOTAL_ANSWERABLE = QUESTIONS.filter(
  (q) => q.type !== "calculated"
).length;

const SCORED_TOTAL = QUESTIONS.filter((q) => q.type === "scored").length;

const OPERATIONAL_QUESTION_NUMBERS = QUESTIONS.filter(
  (q) => q.number >= 11 && q.number <= 20
).map((q) => q.number);

const INTERVIEW_QUESTION_NUMBERS = QUESTIONS.filter(
  (q) => q.number >= 1 && q.number <= 10 && q.type !== "calculated"
).map((q) => q.number);

export interface InterviewCompleteness {
  total: number;
  answered: number;
  pending: number;
  pendingNumbers: number[];
}

export interface OperationalDocumentCompleteness {
  total: number;
  answeredTotal: number;
  answeredViaDocument: number;
  answeredOther: number;
  pending: number;
}

/** Q1–Q10 preenchidas via entrevista (Quick Scan) — DOC-24. */
export function calculateInterviewCompleteness(
  responses: QuestionResponse[]
): InterviewCompleteness {
  const interview = responses.filter((r) =>
    INTERVIEW_QUESTION_NUMBERS.includes(r.question_number)
  );

  const answered = interview.filter(
    (r) => r.answer != null && String(r.answer).trim() !== ""
  );

  const answeredNumbers = new Set(answered.map((r) => r.question_number));
  const pendingNumbers = INTERVIEW_QUESTION_NUMBERS.filter(
    (n) => !answeredNumbers.has(n)
  );

  return {
    total: INTERVIEW_QUESTION_NUMBERS.length,
    answered: answered.length,
    pending: pendingNumbers.length,
    pendingNumbers,
  };
}

export function calculateOperationalDocumentCompleteness(
  responses: QuestionResponse[]
): OperationalDocumentCompleteness {
  const operational = responses.filter((r) =>
    OPERATIONAL_QUESTION_NUMBERS.includes(r.question_number)
  );

  const answered = operational.filter(
    (r) => r.answer != null && String(r.answer).trim() !== ""
  );

  const answeredViaDocument = answered.filter((r) =>
    isDocumentOriginObservation(r.observations)
  ).length;

  const answeredTotal = answered.length;
  const answeredOther = answeredTotal - answeredViaDocument;
  const pending = OPERATIONAL_QUESTION_NUMBERS.length - answeredTotal;

  return {
    total: OPERATIONAL_QUESTION_NUMBERS.length,
    answeredTotal,
    answeredViaDocument,
    answeredOther,
    pending,
  };
}

export interface CompletenessResult {
  answered: number;
  total: number;
  percentage: number;
  scoredAnswered: number;
  scoredTotal: number;
  scoredPercentage: number;
  missingQuestions: number[];
  level: "low" | "medium" | "high" | "complete";
}

export function calculateCompleteness(
  responses: QuestionResponse[]
): CompletenessResult {
  const answeredSet = new Set(responses.map((r) => r.question_number));
  const answered = responses.filter((r) => r.answer != null && String(r.answer).trim() !== "").length;

  const scoredAnswered = QUESTIONS.filter(
    (q) => q.type === "scored" && answeredSet.has(q.number)
  ).length;

  const missingQuestions = QUESTIONS.filter(
    (q) => q.type !== "calculated" && !answeredSet.has(q.number)
  ).map((q) => q.number);

  const percentage = TOTAL_ANSWERABLE > 0
    ? Math.round((answered / TOTAL_ANSWERABLE) * 100)
    : 0;

  const scoredPercentage = SCORED_TOTAL > 0
    ? Math.round((scoredAnswered / SCORED_TOTAL) * 100)
    : 0;

  let level: CompletenessResult["level"];
  if (percentage >= 95) level = "complete";
  else if (percentage >= 70) level = "high";
  else if (percentage >= 40) level = "medium";
  else level = "low";

  return {
    answered,
    total: TOTAL_ANSWERABLE,
    percentage,
    scoredAnswered,
    scoredTotal: SCORED_TOTAL,
    scoredPercentage,
    missingQuestions,
    level,
  };
}
