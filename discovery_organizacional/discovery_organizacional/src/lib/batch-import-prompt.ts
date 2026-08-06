import { QUESTIONS } from "./questions";

function buildScoredQuestionReference(): string {
  return QUESTIONS.filter((q) => q.type === "scored" || q.type === "number" || q.type === "select")
    .map((q) => {
      let ref = `Q${q.number} (${q.key}): ${q.description}`;
      if (q.scaleOptions) {
        const opts = q.scaleOptions.filter((o) => o.label);
        ref += ` [${opts.map((o) => `${o.value}=${o.label}`).join("; ")}]`;
      }
      if (q.selectOptions) {
        ref += ` [Opções: ${q.selectOptions.join(", ")}]`;
      }
      return ref;
    })
    .join("\n");
}

export function buildBatchImportPrompt(): string {
  return `Você é um analista sênior de processos. Você está recebendo um fluxo de processo previamente mapeado (exportado de Miro, Bizagi, Visio ou similar).

## OBJETIVO

Analise o fluxo/documento e produza:
1. Mapeamento completo do processo AS-IS (como é hoje)
2. Análise TO-BE com sugestões de automação usando ferramentas modernas
3. Scores estimados para o questionário de automação
4. Fluxogramas AS-IS e TO-BE em formato React Flow

## ANÁLISE TO-BE

Para cada etapa do processo, avalie se pode ser automatizada e com qual ferramenta:
- **RPA (Power Automate / UiPath)**: Para interações com sistemas legados, preenchimento de formulários, extração de dados de telas
- **N8N / Integração API**: Para integrações entre sistemas, webhooks, transformação de dados, orquestração
- **IA / Cursor / GPT**: Para análise de documentos, classificação, extração de informações não estruturadas, geração de conteúdo
- **Automação nativa**: Para funcionalidades que o próprio sistema oferece (macros, regras de negócio configuráveis)
- **Humano obrigatório**: Decisões de alto julgamento, aprovações legais, atendimento empático

## SCORING

Preencha o máximo possível destas perguntas com base no que o fluxo revela:

${buildScoredQuestionReference()}

Para perguntas que o fluxo não tem informação suficiente, omita (não invente).

## FORMATO DE RESPOSTA (JSON)

{
  "process_name": "Nome do processo",
  "area_name": "Área identificada",
  "sub_area_name": "Sub-área (se identificável)",
  "process_summary": "Resumo do processo em 2-3 frases",
  "as_is_steps": [
    {
      "order": 1,
      "description": "Descrição da etapa",
      "actor": "Quem executa (papel/cargo)",
      "system": "Sistema usado",
      "type": "manual|automated|hybrid",
      "estimated_time_minutes": 5
    }
  ],
  "systems_identified": ["Sistema 1", "Sistema 2"],
  "inputs": ["Input 1"],
  "outputs": ["Output 1"],
  "to_be_analysis": {
    "automatable_steps": [
      {
        "step_order": 1,
        "original_description": "Etapa original",
        "automation_description": "Como ficaria automatizado",
        "tool": "RPA (Power Automate)|N8N|IA/GPT|Automação nativa",
        "complexity": "low|medium|high",
        "saving_hours_monthly": 8,
        "justification": "Por que esta ferramenta é a melhor opção"
      }
    ],
    "requires_human": [
      {
        "step_order": 3,
        "description": "Etapa que continua manual",
        "reason": "Por que não pode ser automatizada"
      }
    ],
    "recommended_stack": "Descrição da stack recomendada",
    "estimated_dev_hours": 120,
    "automation_percentage": 75,
    "quick_wins": ["Automação simples que pode ser feita em 1-2 semanas"],
    "implementation_phases": [
      {"phase": 1, "description": "O que fazer primeiro", "estimated_weeks": 2}
    ]
  },
  "pre_filled_answers": [
    {
      "questionNumber": 9,
      "answer": "Resposta inferida do fluxo",
      "score": 4,
      "confidence": "high|medium|low",
      "source": "Trecho ou elemento do fluxo que justifica"
    }
  ],
  "flowchart_as_is": {
    "nodes": [
      {"id": "start", "type": "input", "data": {"label": "Início"}, "position": {"x": 250, "y": 0}},
      {"id": "step1", "type": "default", "data": {"label": "Etapa 1"}, "position": {"x": 250, "y": 100}}
    ],
    "edges": [
      {"id": "e-start-step1", "source": "start", "target": "step1"}
    ]
  },
  "flowchart_to_be": {
    "nodes": [
      {"id": "start", "type": "input", "data": {"label": "Início"}, "position": {"x": 250, "y": 0}},
      {"id": "auto1", "type": "default", "data": {"label": "🤖 Etapa automatizada"}, "position": {"x": 250, "y": 100}},
      {"id": "human1", "type": "default", "data": {"label": "👤 Etapa manual"}, "position": {"x": 250, "y": 200}}
    ],
    "edges": [
      {"id": "e-start-auto1", "source": "start", "target": "auto1", "animated": true},
      {"id": "e-auto1-human1", "source": "auto1", "target": "human1"}
    ]
  },
  "estimated_fte": {
    "num_collaborators": 2,
    "periodicity": "Semanal",
    "frequency_count": 5,
    "execution_time_minutes": 15
  },
  "observations": "Observações gerais"
}

## REGRAS

- Use "animated": true nas edges do fluxograma TO-BE para etapas automatizadas
- No TO-BE, prefixe etapas com 🤖 (automatizado) ou 👤 (manual) no label
- Posicione nodes verticalmente com 100px de espaçamento
- Se o documento for um fluxograma visual exportado como PDF, interprete swimlanes, decisões (losangos), atividades (retângulos), etc.
- Seja conservador nos scores: se não tem informação clara, use confidence "low"
- Priorize quick-wins no TO-BE (automações simples que geram valor rápido)`;
}
