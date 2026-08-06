import { callJsonAgent } from "./openai-client";
import type { CoherenceValidatorOutput } from "./types";
import type { ConsolidatedInput, DocumentConflict } from "@/types";
import type { DocumentExtract } from "@/lib/db/flowchart-queries";

/**
 * Agent 2 — Coherence Validator
 *
 * Recebe o output do Agent 1 e decide se há informação suficiente para
 * desenhar um AS-IS robusto. Quando insuficiente, devolve a lista de
 * aspectos faltantes com severidade e pergunta direcionada ao usuário.
 */
export async function runCoherenceValidator(
  input: ConsolidatedInput,
  documentTexts: DocumentExtract[] = []
): Promise<CoherenceValidatorOutput> {
  if (!input.description.trim()) {
    return {
      coherent: false,
      missingAspects: [
        {
          aspect: "Descrição do processo",
          severity: "critical",
          questionToUser:
            "Descreva como o processo funciona, do início ao fim, em pelo menos 3 frases.",
        },
      ],
      confidence: 0,
      rationale: "Nenhuma descrição foi fornecida.",
    };
  }

  const systemPrompt = `Você é um analista de processos sênior. Sua única responsabilidade é decidir se um conjunto de informações sobre um processo é SUFICIENTE para desenhar um fluxograma AS-IS robusto em padrão BPM.

Um AS-IS robusto precisa, no mínimo, de:
1. Trigger / gatilho que inicia o processo
2. Sequência de pelo menos 3 passos identificáveis
3. Pelo menos um ator/responsável claro
4. Critério de fim do processo (sucesso ou término)
5. Sistemas envolvidos (mesmo que seja só "planilha" ou "e-mail")

Você só considera o processo "coerente" se TODOS os 5 itens críticos estiverem cobertos. Senão, liste o que falta.

Responda em pt-BR.`;

  const multiDocBlock =
    documentTexts.length >= 2
      ? `

## Documentos individuais (detectar conflitos)

${documentTexts
  .map(
    (d) =>
      `### ${d.file_name}\n${d.extracted_text.slice(0, 4000)}${
        d.extracted_text.length > 4000 ? "\n[…truncado]" : ""
      }`
  )
  .join("\n\n")}

Além da avaliação de coerência, identifique CONFLITOS entre documentos quando descrevem o mesmo aspecto (gatilho, sequência, responsável, sistema, critério de fim) de forma contraditória.`
      : "";

  const userPrompt = `## Input consolidado

Descrição:
${input.description}

Sistemas mencionados: ${input.systems.join(", ") || "(nenhum)"}
Atores mencionados: ${input.actors.join(", ") || "(nenhum)"}
Gatilhos mencionados: ${(input.triggers ?? []).join(", ") || "(nenhum)"}
${multiDocBlock}

## Tarefa

Retorne APENAS um JSON válido (sem markdown) no formato:

{
  "coherent": boolean,
  "missingAspects": [
    {
      "aspect": "nome curto do que falta (ex: 'Trigger inicial')",
      "severity": "critical" | "recommended",
      "questionToUser": "pergunta direta em pt-BR para o usuário preencher essa lacuna"
    }
  ],
  "documentConflicts": [
    {
      "aspect": "dimensão em conflito (ex: 'Responsável pela aprovação')",
      "fileNames": ["doc-a.pdf", "doc-b.docx"],
      "summary": "resumo curto da divergência",
      "questionToUser": "pergunta para o analista decidir qual versão prevalece"
    }
  ],
  "confidence": número entre 0 e 1 (sua confiança na avaliação),
  "rationale": "1-2 frases explicando o porquê"
}

Regras:
- "coherent": true SOMENTE se todos os 5 itens críticos da regra estão cobertos.
- "missingAspects" pode listar tanto críticos quanto recomendados; o usuário precisa preencher os críticos antes de avançar.
- Se "coherent" = true, "missingAspects" deve estar vazio ou só com items "recommended".
- "questionToUser" precisa ser direta, em pt-BR, sem jargão.
- "documentConflicts": liste apenas divergências reais entre documentos; array vazio se não houver conflito ou se há apenas um documento.
- Conflitos documentais NÃO invalidam "coherent" sozinhos — mas devem ser listados para revisão humana.`;

  const result = await callJsonAgent<{
    coherent?: boolean;
    missingAspects?: Array<{
      aspect?: string;
      severity?: "critical" | "recommended";
      questionToUser?: string;
    }>;
    documentConflicts?: Array<{
      aspect?: string;
      fileNames?: string[];
      summary?: string;
      questionToUser?: string;
    }>;
    confidence?: number;
    rationale?: string;
  }>({
    systemPrompt,
    userPrompt,
    temperature: 0.1,
    maxTokens: documentTexts.length >= 2 ? 2500 : 1500,
  });

  const missingAspects = (result.missingAspects ?? [])
    .filter((m) => m.aspect && m.questionToUser)
    .map((m) => ({
      aspect: m.aspect as string,
      severity: (m.severity === "critical" ? "critical" : "recommended") as
        | "critical"
        | "recommended",
      questionToUser: m.questionToUser as string,
    }));

  const documentConflicts: DocumentConflict[] = (result.documentConflicts ?? [])
    .filter(
      (c) =>
        c.aspect &&
        c.questionToUser &&
        Array.isArray(c.fileNames) &&
        c.fileNames.length >= 2
    )
    .map((c) => ({
      aspect: c.aspect as string,
      fileNames: (c.fileNames as string[]).map((f) => f.trim()).filter(Boolean),
      summary: (c.summary ?? "").trim(),
      questionToUser: c.questionToUser as string,
    }));

  const hasCritical = missingAspects.some((m) => m.severity === "critical");
  const coherent = result.coherent === true && !hasCritical;

  return {
    coherent,
    missingAspects,
    documentConflicts:
      documentConflicts.length > 0 ? documentConflicts : undefined,
    confidence: clamp01(result.confidence ?? 0),
    rationale: (result.rationale ?? "").trim(),
  };
}

function clamp01(n: number): number {
  if (Number.isNaN(n)) return 0;
  return Math.max(0, Math.min(1, n));
}
