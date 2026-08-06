import { callTextAgent } from "./openai-client";
import {
  MERMAID_BPM_PROMPT_BLOCK,
  formatBpmLintFeedback,
  lintBpmConventions,
  sanitizeMermaid,
  validateMermaidLR,
} from "../mermaid-bpm";
import { newAiRun, DEFAULT_AI_MODEL } from "./ai-run";
import { mermaidToReactFlow } from "../flowchart/mermaid-to-reactflow";
import type { MermaidGeneratorOutput } from "./types";
import type {
  ConsolidatedInput,
  ReactFlowJson,
  ReviewAnswers,
  ReviewForm,
} from "@/types";

/**
 * Agent 5 — Mermaid Generator
 *
 * Gera o fluxograma HORIZONTAL final em Mermaid (flowchart LR) com
 * convenções BPM, considerando: input consolidado, formulário de revisão
 * e respostas do usuário (incluindo opções customizadas e info livre extra).
 *
 * Faz auto-retry de 1 tentativa quando `lintBpmConventions` detecta
 * antipadrões semânticos (ex.: gateway sem `?`, atividade no gerúndio).
 */
export async function runMermaidGenerator(opts: {
  consolidatedInput: ConsolidatedInput;
  reviewForm: ReviewForm;
  reviewAnswers: ReviewAnswers;
}): Promise<MermaidGeneratorOutput> {
  const answersBlock = buildAnswersBlock(opts.reviewForm, opts.reviewAnswers);

  const systemPrompt = `Você é um analista de processos sênior especializado em BPM. Sua função é desenhar um fluxograma AS-IS horizontal em Mermaid, seguindo rigorosamente as convenções BPM abaixo.

${MERMAID_BPM_PROMPT_BLOCK}

Você NÃO inventa passos. Tudo no diagrama precisa ter respaldo na descrição consolidada, nas respostas do usuário ou na informação adicional fornecida.

Sua saída deve ser APENAS o conteúdo Mermaid, sem cercas de Markdown, sem texto antes ou depois, começando com "flowchart LR".`;

  const userPrompt = buildMermaidUserPrompt({
    consolidatedInput: opts.consolidatedInput,
    answersBlock,
    additionalInfo: opts.reviewAnswers.additionalInfo,
  });

  const firstRaw = await callTextAgent({
    systemPrompt,
    userPrompt,
    temperature: 0.2,
    maxTokens: 2500,
  });

  let candidate = sanitizeMermaid(firstRaw);
  const validation = validateMermaidLR(candidate);
  if (!validation.ok) {
    throw new Error(`Mermaid gerado é inválido: ${validation.error}`);
  }

  let lint = lintBpmConventions(candidate);

  if (lint.errors.length > 0) {
    const feedback = formatBpmLintFeedback(lint);
    const retryPrompt = `${userPrompt}

---

## Versão anterior gerada (precisa de correção)

\`\`\`
${candidate}
\`\`\`

## Feedback do linter BPM

${feedback}

## Tarefa do retry

Corrija APENAS os antipadrões listados acima, mantendo a mesma estrutura, IDs e fluxo do diagrama anterior. Não adicione nem remova nós; apenas ajuste labels para respeitar as convenções BPM. Retorne SOMENTE o Mermaid corrigido.`;

    const retryRaw = await callTextAgent({
      systemPrompt,
      userPrompt: retryPrompt,
      temperature: 0.1,
      maxTokens: 2500,
    });

    const retryCandidate = sanitizeMermaid(retryRaw);
    const retryValidation = validateMermaidLR(retryCandidate);
    if (!retryValidation.ok) {
      throw new Error(
        `Mermaid do retry é inválido: ${retryValidation.error}`
      );
    }
    candidate = retryCandidate;
    lint = lintBpmConventions(candidate);
  }

  if (lint.errors.length > 0 || lint.warnings.length > 0) {
    console.warn(
      `[mermaid-generator] BPM lint após retry: ${lint.errors.length} erro(s), ${lint.warnings.length} warning(s).`,
      lint.errors.concat(lint.warnings)
    );
  }

  const systems = extractSystemsFromMermaid(
    candidate,
    opts.consolidatedInput.systems
  );

  const run = newAiRun(DEFAULT_AI_MODEL);
  let reactflow_json: ReactFlowJson | null = null;
  try {
    const conv = mermaidToReactFlow(candidate, {
      defaultSource: "ai-generated",
      aiRunId: run.ai_run_id,
      aiModel: run.ai_model,
    });
    reactflow_json = conv.json;
  } catch (err) {
    // Fluxo Mermaid pode passar nos validadores básicos mas não cair na
    // gramática que os extractors entendem. Não bloqueamos — usuário pode
    // disparar /migrate depois ou pedir ajustes pelo chat.
    console.warn(
      "[mermaid-generator] conversão para reactflow_json falhou:",
      err instanceof Error ? err.message : err
    );
  }

  return {
    mermaid_definition: candidate,
    systems,
    reactflow_json,
    ai_run_id: run.ai_run_id,
    ai_model: run.ai_model,
  };
}

function buildMermaidUserPrompt(opts: {
  consolidatedInput: ConsolidatedInput;
  answersBlock: string;
  additionalInfo?: string;
}): string {
  return `## Descrição consolidada do processo
${opts.consolidatedInput.description}

## Sistemas identificados
${opts.consolidatedInput.systems.join(", ") || "(nenhum)"}

## Atores identificados
${opts.consolidatedInput.actors.join(", ") || "(nenhum)"}

## Gatilhos
${(opts.consolidatedInput.triggers ?? []).join(", ") || "(nenhum)"}

## Respostas do formulário de revisão
${opts.answersBlock}

## Informação adicional fornecida pelo usuário
${opts.additionalInfo?.trim() || "(nenhuma)"}

## Tarefa

Gere o Mermaid AS-IS horizontal completo seguindo o bloco de convenções BPM no system prompt. Requisitos específicos desta geração:
- Comece com \`((Início))\` (ou evento de gatilho equivalente, ex.: \`((Pedido recebido))\`) e termine com um ou mais eventos de fim.
- Use caminhos de exceção tracejados (\`-.->\`) quando o fluxo for alternativo / de erro.
- Use IDs curtos em snake_case (n1, n2, dec1, sys1...) sem espaços/acentos.
- Mantenha entre 6 e 20 nós para preservar legibilidade.

Retorne SOMENTE o conteúdo Mermaid.`;
}

function buildAnswersBlock(form: ReviewForm, answers: ReviewAnswers): string {
  if (!form.questions.length) return "(formulário vazio)";

  const byId = new Map(form.questions.map((q) => [q.id, q]));
  const lines: string[] = [];

  for (const ans of answers.answers) {
    const q = byId.get(ans.questionId);
    if (!q) continue;
    if (ans.skipped) {
      lines.push(`- [${q.category}] ${q.prompt}\n  → Usuário optou por não responder.`);
      continue;
    }
    if (ans.customAnswer?.trim()) {
      lines.push(
        `- [${q.category}] ${q.prompt}\n  → Resposta customizada: ${ans.customAnswer.trim()}`
      );
      continue;
    }
    if (ans.optionId) {
      const opt = q.options.find((o) => o.id === ans.optionId);
      if (opt) {
        lines.push(
          `- [${q.category}] ${q.prompt}\n  → ${opt.label}${
            opt.implications ? ` (${opt.implications})` : ""
          }`
        );
      }
    }
  }

  return lines.length ? lines.join("\n\n") : "(sem respostas válidas)";
}

/**
 * Faz pass-through nos sistemas mencionados pelo Agent 1, e tenta extrair
 * sistemas adicionais que apareçam como nós BPM `[/Texto/]` no Mermaid.
 */
function extractSystemsFromMermaid(
  mermaid: string,
  baseline: string[]
): string[] {
  const set = new Set(baseline.map((s) => s.trim()).filter(Boolean));

  // Captura `[/.../]` (forma "sistema" em BPM convencionada neste projeto).
  const regex = /\[\/([^/\]]{2,80})\/\]/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(mermaid)) !== null) {
    const name = match[1].trim();
    if (name) set.add(name);
  }

  return Array.from(set);
}
