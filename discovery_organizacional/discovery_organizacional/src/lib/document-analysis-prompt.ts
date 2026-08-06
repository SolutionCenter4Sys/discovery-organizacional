import { QUESTIONS } from "./questions";

function buildQuestionKeys(): string {
  return QUESTIONS.filter((q) => q.type !== "calculated")
    .map(
      (q) =>
        `Q${q.number} (${q.key}): ${q.description}${q.scaleOptions ? ` [Escala 1-5: ${q.scaleOptions.filter((o) => o.label).map((o) => `${o.value}=${o.label}`).join("; ")}]` : ""}${q.selectOptions ? ` [Opções: ${q.selectOptions.join(", ")}]` : ""}`
    )
    .join("\n");
}

export function buildDocumentAnalysisPrompt(): string {
  return `Você é um analista de processos organizacionais. Analise o documento/texto fornecido e extraia todas as informações relevantes para mapear um processo organizacional.

## OBJETIVO

A partir do documento, preencha o máximo possível das seguintes perguntas do questionário de discovery:

${buildQuestionKeys()}

## INSTRUÇÕES

1. Analise o texto cuidadosamente
2. Identifique etapas do processo, sistemas mencionados, inputs/outputs, frequência, volume, etc.
3. Para perguntas com escala 1-5, sugira uma nota baseada na análise do documento
4. Retorne APENAS um JSON válido no formato abaixo

## FORMATO DE RESPOSTA

{
  "process_name": "Nome do processo identificado",
  "process_summary": "Resumo do processo em 2-3 frases",
  "steps": [
    {"order": 1, "description": "Descrição da etapa", "system": "Sistema usado (se mencionado)", "type": "manual|automated|hybrid"}
  ],
  "systems_identified": ["Sistema 1", "Sistema 2"],
  "inputs": ["Input 1", "Input 2"],
  "outputs": ["Output 1", "Output 2"],
  "pre_filled_answers": [
    {
      "questionNumber": 1,
      "answer": "resposta extraída",
      "score": null,
      "confidence": "high|medium|low",
      "source": "trecho do documento que justifica"
    }
  ],
  "flowchart": {
    "nodes": [
      {"id": "1", "type": "input", "data": {"label": "Início"}, "position": {"x": 250, "y": 0}},
      {"id": "2", "type": "default", "data": {"label": "Etapa 1"}, "position": {"x": 250, "y": 100}}
    ],
    "edges": [
      {"id": "e1-2", "source": "1", "target": "2", "animated": true}
    ]
  },
  "observations": "Observações gerais sobre o processo"
}

IMPORTANTE: 
- Não invente informações. Se algo não está no documento, não inclua.
- Para "confidence", use "high" quando a info é explícita, "medium" para inferências razoáveis, "low" para suposições.
- O flowchart deve refletir fielmente as etapas do processo identificadas no documento.`;
}
