import { callJsonAgent } from "./openai-client";
import type { ExceptionReviewerOutput } from "./types";
import type {
  ConsolidatedInput,
  ReviewOption,
  ReviewQuestion,
  ReviewQuestionCategory,
} from "@/types";

const VALID_CATEGORIES: ReviewQuestionCategory[] = [
  "exception",
  "edge_case",
  "business_rule",
  "system_integration",
  "sla",
  "actor_handoff",
];

/**
 * Agent 3 — Exception Reviewer
 *
 * Recebe o input consolidado coerente e gera um formulário de perguntas
 * direcionadas para tornar o AS-IS robusto. Cada pergunta deve trazer
 * opções personalizadas baseadas no contexto, semelhante ao padrão de
 * perguntas do Cursor em modo plan.
 *
 * Regras fixas (aplicadas após o parse para garantir invariantes):
 *  - allowSkip: true em toda pergunta
 *  - allowCustom: true em toda pergunta
 *  - Pelo menos 2 opções por pergunta
 */
export async function runExceptionReviewer(
  input: ConsolidatedInput
): Promise<ExceptionReviewerOutput> {
  const systemPrompt = `Você é um analista de processos sênior especializado em descoberta de exceções e edge cases. Sua função é gerar perguntas direcionadas para tornar um fluxograma AS-IS ROBUSTO, cobrindo cenários que normalmente são esquecidos.

Boas perguntas:
- São específicas para o processo descrito (não genéricas)
- Trazem 3 a 5 opções de resposta sugeridas, personalizadas ao contexto
- Cobrem categorias como: exceções, edge cases, regras de negócio, integrações entre sistemas, SLAs e handoffs entre atores
- Têm um curto "rationale" explicando POR QUÊ a pergunta importa

Responda em pt-BR.`;

  const userPrompt = `## Processo (input consolidado)

Descrição:
${input.description}

Sistemas: ${input.systems.join(", ") || "(nenhum)"}
Atores: ${input.actors.join(", ") || "(nenhum)"}
Gatilhos: ${(input.triggers ?? []).join(", ") || "(nenhum)"}

## Tarefa

Gere de 5 a 10 perguntas críticas para revisar o processo e gerar um fluxograma AS-IS robusto.

Retorne APENAS um JSON válido (sem markdown) no formato:

{
  "questions": [
    {
      "id": "q1",
      "category": "exception" | "edge_case" | "business_rule" | "system_integration" | "sla" | "actor_handoff",
      "prompt": "pergunta em pt-BR",
      "rationale": "1 frase explicando por que a pergunta importa",
      "options": [
        { "id": "opt1", "label": "opção 1 personalizada ao contexto", "implications": "opcional: o que essa resposta implica para o fluxograma" },
        { "id": "opt2", "label": "opção 2", "implications": "..." }
      ]
    }
  ],
  "estimatedRobustness": número entre 0 e 1 estimando o quão robusto será o AS-IS DEPOIS de respondidas essas perguntas
}

Regras OBRIGATÓRIAS:
- Cada pergunta DEVE ter no mínimo 3 e no máximo 5 opções.
- As opções devem ser ESPECÍFICAS para o processo descrito, não genéricas.
- NÃO inclua opções como "Não responder" ou "Outro" — a UI já adiciona essas.
- Distribua as perguntas em pelo menos 3 categorias diferentes quando possível.
- "category" deve ser um dos valores listados.
- IDs (id de pergunta e de opção) devem ser únicos e em snake_case curto.`;

  const result = await callJsonAgent<{
    questions?: Array<{
      id?: string;
      category?: string;
      prompt?: string;
      rationale?: string;
      options?: Array<{
        id?: string;
        label?: string;
        implications?: string;
      }>;
    }>;
    estimatedRobustness?: number;
  }>({ systemPrompt, userPrompt, temperature: 0.3, maxTokens: 3000 });

  const questions: ReviewQuestion[] = (result.questions ?? [])
    .map((q, idx) => sanitizeQuestion(q, idx))
    .filter((q): q is ReviewQuestion => q !== null);

  return {
    questions,
    estimatedRobustness: clamp01(result.estimatedRobustness ?? 0.5),
  };
}

function sanitizeQuestion(
  raw: {
    id?: string;
    category?: string;
    prompt?: string;
    rationale?: string;
    options?: Array<{ id?: string; label?: string; implications?: string }>;
  },
  idx: number
): ReviewQuestion | null {
  const prompt = (raw.prompt ?? "").trim();
  if (!prompt) return null;

  const options: ReviewOption[] = [];
  for (const [oIdx, o] of (raw.options ?? []).entries()) {
    const label = (o.label ?? "").trim();
    if (!label) continue;
    options.push({
      id: (o.id ?? `opt_${oIdx + 1}`).trim(),
      label,
      implications: o.implications?.trim() || undefined,
    });
  }

  if (options.length < 2) return null;

  const category = (
    VALID_CATEGORIES.includes(raw.category as ReviewQuestionCategory)
      ? raw.category
      : "exception"
  ) as ReviewQuestionCategory;

  return {
    id: (raw.id ?? `q_${idx + 1}`).trim(),
    category,
    prompt,
    rationale: (raw.rationale ?? "").trim(),
    options,
    allowSkip: true,
    allowCustom: true,
  };
}

function clamp01(n: number): number {
  if (Number.isNaN(n)) return 0;
  return Math.max(0, Math.min(1, n));
}
