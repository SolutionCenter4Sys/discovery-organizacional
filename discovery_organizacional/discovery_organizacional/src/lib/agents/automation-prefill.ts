import { callJsonAgent } from "./openai-client";
import { QUESTIONS } from "@/lib/questions";
import type { Question } from "@/lib/questions";

/**
 * Prefill Agent — Épico 01.04
 *
 * A partir do fluxograma Mermaid + metadados consolidados, tenta responder
 * automaticamente o máximo de perguntas do questionário de automação.
 * Retorna respostas com campo `confidence: 'high' | 'medium' | 'low'`.
 * Somente perguntas com confidence == 'high' serão auto-preenchidas.
 * Perguntas de volume/ROI (Q18, Q31, Q33) ficam em branco (precisam do usuário).
 */

export interface PrefillAnswer {
  questionNumber: number;
  questionKey: string;
  answer: string;
  score: number | null;
  confidence: "high" | "medium" | "low";
  rationale: string;
  source: "ai-prefill";
}

export interface AutomationPrefillOutput {
  answers: PrefillAnswer[];
  coveragePercent: number;
  skippedQuestions: number[];
}

// Perguntas que dependem de dados que o usuário deve fornecer (volume, custos)
const MANUAL_ONLY_QUESTIONS = new Set([18, 31, 33, 34]);

// Perguntas de identificação que já foram preenchidas na criação
const IDENTITY_QUESTIONS = new Set([1, 2, 3, 4, 5, 6, 7]);

function buildQuestionsBlock(questions: Question[]): string {
  return questions
    .filter((q) => !MANUAL_ONLY_QUESTIONS.has(q.number) && !IDENTITY_QUESTIONS.has(q.number))
    .map((q) => {
      let block = `Q${q.number}. ${q.label} [tipo: ${q.type}]`;
      if (q.scaleOptions?.length) {
        const opts = q.scaleOptions.map((o) => `${o.value}=${o.label}`).join(", ");
        block += `\n   Escala: ${opts}`;
      }
      if (q.selectOptions) {
        block += `\n   Opções: ${q.selectOptions.join(", ")}`;
      }
      block += `\n   Descrição: ${q.description}`;
      return block;
    })
    .join("\n\n");
}

export async function runAutomationPrefill(opts: {
  processName: string;
  mermaidDefinition: string;
  systems: string[];
  actors?: string[];
  consolidatedDescription?: string;
}): Promise<AutomationPrefillOutput> {
  const inferableQuestions = QUESTIONS.filter(
    (q) => !MANUAL_ONLY_QUESTIONS.has(q.number) && !IDENTITY_QUESTIONS.has(q.number)
  );

  const systemPrompt = `Você é um analista sênior de processos avaliando o potencial de automação de um processo organizacional.

Com base no fluxograma Mermaid fornecido e nos metadados, responda as perguntas do questionário de avaliação.
Para cada pergunta, forneça:
- answer: a resposta (texto ou número da escala)
- score: null para texto, número 1-5 para perguntas scored
- confidence: "high" se você tem certeza baseado no fluxo, "medium" se é uma inferência razoável, "low" se é especulação
- rationale: justificativa breve

REGRAS:
- Só responda "high" quando a evidência for EXPLÍCITA no fluxo
- Para perguntas sobre frequência/volume (se não informado), use "low"
- Para perguntas sobre tecnologia: se o fluxo menciona sistemas, use "high"; senão "medium"
- Para perguntas de estabilidade do processo: baseie-se na estrutura do fluxo (muitos gateways = menos estável)
- Retorne APENAS JSON válido, sem markdown`;

  const userPrompt = `Processo: ${opts.processName}
Sistemas envolvidos: ${opts.systems.join(", ") || "não identificados"}
Atores: ${opts.actors?.join(", ") || "não identificados"}
${opts.consolidatedDescription ? `\nDescrição: ${opts.consolidatedDescription}` : ""}

Fluxograma (Mermaid):
${opts.mermaidDefinition}

Perguntas para responder:
${buildQuestionsBlock(QUESTIONS)}

Retorne JSON com este formato:
{
  "answers": [
    {
      "questionNumber": 8,
      "questionKey": "process_documented",
      "answer": "Sim",
      "score": null,
      "confidence": "high",
      "rationale": "O fluxo foi explicitamente mapeado"
    }
  ]
}`;

  type RawOutput = {
    answers: Array<{
      questionNumber: number;
      questionKey: string;
      answer: string;
      score: number | null;
      confidence: "high" | "medium" | "low";
      rationale: string;
    }>;
  };

  const raw = await callJsonAgent<RawOutput>({
    systemPrompt,
    userPrompt,
    temperature: 0.1,
    maxTokens: 3000,
  });

  const answers: PrefillAnswer[] = (raw.answers ?? []).map((a) => ({
    ...a,
    source: "ai-prefill" as const,
  }));

  const highCount = answers.filter((a) => a.confidence === "high").length;
  const coveragePercent = Math.round(
    (highCount / inferableQuestions.length) * 100
  );

  const answeredNums = new Set(answers.map((a) => a.questionNumber));
  const skippedQuestions = inferableQuestions
    .filter((q) => !answeredNums.has(q.number))
    .map((q) => q.number);

  return { answers, coveragePercent, skippedQuestions };
}
