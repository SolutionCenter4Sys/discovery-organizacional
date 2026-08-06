import { callJsonAgent } from "./openai-client";
import {
  MERMAID_BPM_PROMPT_BLOCK,
  formatBpmLintFeedback,
  lintBpmConventions,
  sanitizeMermaid,
  validateMermaidLR,
} from "../mermaid-bpm";
import type { ApproverOutput } from "./types";
import type {
  ApproverDecision,
  ConsolidatedInput,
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
 * Agent 4 — Approver
 *
 * Recebe um pedido de alteração via chat sobre um fluxograma já aprovado.
 * Decide:
 *  - "accept": alteração é coerente, pode ser aplicada → devolve novo mermaid
 *  - "needs_review": introduz nova exceção/edge case → devolve novas perguntas
 *  - "reject": pedido incoerente ou perigoso → fluxograma fica como está
 */
export async function runApprover(opts: {
  currentMermaid: string;
  currentSystems: string[];
  consolidatedInput: ConsolidatedInput;
  userRequest: string;
}): Promise<ApproverOutput> {
  const systemPrompt = `Você é o agente APROVADOR de mudanças num fluxograma AS-IS BPM. Você recebe:
- O fluxograma atual em Mermaid (flowchart LR)
- O input consolidado do processo
- Um pedido do usuário para mudar/atualizar o fluxograma

Sua função é decidir UMA das três coisas:
1. "accept" — a mudança é coerente com o processo, pode ser aplicada. Devolva o NOVO mermaid completo.
2. "needs_review" — a mudança introduz nova exceção, novo edge case ou nova integração que precisa ser revisada. Gere novas perguntas no padrão do Agent 3.
3. "reject" — o pedido é incoerente, contraditório com o processo descrito, ou pede algo perigoso/fora de escopo.

NUNCA invente passos que não foram mencionados. Quando aceitar, o novo Mermaid DEVE seguir rigorosamente as convenções BPM abaixo.

${MERMAID_BPM_PROMPT_BLOCK}

Responda em pt-BR.`;

  const userPrompt = `## Mermaid atual

\`\`\`
${opts.currentMermaid}
\`\`\`

## Sistemas atuais
${opts.currentSystems.join(", ") || "(nenhum)"}

## Descrição consolidada
${opts.consolidatedInput.description}

## Pedido do usuário
"""
${opts.userRequest}
"""

## Tarefa

Retorne APENAS um JSON válido (sem markdown) no formato:

{
  "decision": "accept" | "needs_review" | "reject",
  "rationale": "1-3 frases em pt-BR explicando a decisão",
  "newMermaid": "(somente quando decision='accept') o NOVO conteúdo Mermaid completo, começando com 'flowchart LR'",
  "newSystems": ["(somente quando decision='accept') lista atualizada de sistemas; se nenhum mudou, repita a lista atual"],
  "appliedPatch": "(opcional, para 'accept') uma frase curta resumindo o que mudou",
  "newQuestions": [
    "(somente quando decision='needs_review') array no formato do Agent 3:",
    {
      "id": "string",
      "category": "exception" | "edge_case" | "business_rule" | "system_integration" | "sla" | "actor_handoff",
      "prompt": "string",
      "rationale": "string",
      "options": [{ "id": "string", "label": "string", "implications": "string opcional" }]
    }
  ]
}

Regras:
- Para "accept": o mermaid resultante DEVE começar com "flowchart LR" e respeitar TODAS as convenções BPM do system prompt (formas dos nós, nomenclatura por tipo, antipadrões).
- Para "needs_review": cada nova pergunta deve ter no mínimo 3 opções personalizadas ao contexto.
- Para "reject": só rationale é obrigatório.`;

  const result = await callJsonAgent<{
    decision?: string;
    rationale?: string;
    newMermaid?: string;
    newSystems?: string[];
    appliedPatch?: string;
    newQuestions?: Array<{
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
  }>({ systemPrompt, userPrompt, temperature: 0.2, maxTokens: 3000 });

  const decision: ApproverDecision = isApproverDecision(result.decision)
    ? result.decision
    : "reject";

  if (decision === "accept") {
    const candidate = sanitizeMermaid(result.newMermaid ?? "");
    const validation = validateMermaidLR(candidate);
    if (!validation.ok) {
      return {
        decision: "reject",
        rationale: `Mermaid retornado pelo aprovador era inválido: ${validation.error}`,
      };
    }

    // Linter BPM rodado APENAS como diagnóstico — não rebaixa para reject
    // para não interromper edições funcionais válidas do usuário.
    const lint = lintBpmConventions(candidate);
    if (lint.errors.length > 0 || lint.warnings.length > 0) {
      console.warn(
        `[approver] BPM lint no Mermaid aceito: ${lint.errors.length} erro(s), ${lint.warnings.length} warning(s).`,
        formatBpmLintFeedback(lint)
      );
    }

    return {
      decision: "accept",
      rationale: (result.rationale ?? "").trim(),
      newMermaid: candidate,
      newSystems: dedupe(result.newSystems ?? opts.currentSystems),
      appliedPatch: result.appliedPatch?.trim() || undefined,
    };
  }

  if (decision === "needs_review") {
    const newQuestions: ReviewQuestion[] = (result.newQuestions ?? [])
      .map((q, idx) => sanitizeQuestion(q, idx))
      .filter((q): q is ReviewQuestion => q !== null);

    if (newQuestions.length === 0) {
      // Sem perguntas válidas, equivale a rejeitar.
      return {
        decision: "reject",
        rationale:
          (result.rationale ?? "").trim() ||
          "O agente solicitou revisão mas não gerou perguntas válidas.",
      };
    }
    return {
      decision: "needs_review",
      rationale: (result.rationale ?? "").trim(),
      newQuestions,
    };
  }

  return {
    decision: "reject",
    rationale:
      (result.rationale ?? "").trim() || "Pedido rejeitado pelo aprovador.",
  };
}

function isApproverDecision(value: unknown): value is ApproverDecision {
  return value === "accept" || value === "needs_review" || value === "reject";
}

function dedupe(arr: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of arr) {
    const key = item.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(item.trim());
  }
  return out;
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

  const options: { id: string; label: string; implications?: string }[] = [];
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
