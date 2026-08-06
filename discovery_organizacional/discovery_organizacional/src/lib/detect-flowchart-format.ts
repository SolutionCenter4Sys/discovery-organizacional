/**
 * Detecta o formato de um documento de processo para guiar a extração
 * no input-validator com instruções específicas por tipo.
 */

export type FlowchartFormat =
  | "mermaid"
  | "bpmn_xml"
  | "drawio_xml"
  | "numbered_steps"
  | "transcribed_flowchart"
  | "meeting_transcript"
  | "prose";

/**
 * Analisa as primeiras linhas (e amostra) do texto para identificar o formato.
 */
export function detectFlowchartFormat(text: string): FlowchartFormat {
  if (!text || !text.trim()) return "prose";
  const trimmed = text.trim();
  const head = trimmed.slice(0, 2000).toLowerCase();

  if (trimmed.startsWith("WEBVTT") || /<v\s+[^>]+>/i.test(trimmed.slice(0, 5000))) {
    return "meeting_transcript";
  }
  if (trimmed.startsWith("[FLUXOGRAMA TRANSCRITO")) {
    return "transcribed_flowchart";
  }

  // Mermaid: começa com keyword de diagrama
  const mermaidKeywords = [
    "flowchart ",
    "graph ",
    "graph\t",
    "sequencediagram",
    "classDiagram".toLowerCase(),
    "stateDiagram".toLowerCase(),
    "erDiagram".toLowerCase(),
    "gantt",
    "pie",
    "mindmap",
    "journey",
  ];
  for (const kw of mermaidKeywords) {
    if (head.startsWith(kw) || head.includes("\n" + kw)) return "mermaid";
  }

  // BPMN XML
  if (
    head.includes("<definitions") ||
    head.includes("<bpmn:") ||
    head.includes('xmlns:bpmn') ||
    head.includes("bpmndi:")
  ) {
    return "bpmn_xml";
  }

  // draw.io / diagrams.net XML
  if (
    head.includes("<mxgraph") ||
    head.includes("<mxcell") ||
    head.includes("diagrams.net") ||
    head.includes("draw.io")
  ) {
    return "drawio_xml";
  }

  // Lista numerada: pelo menos 3 linhas que começam com dígito seguido de . ou )
  const lines = trimmed.split("\n").filter((l) => l.trim().length > 0);
  const numberedCount = lines
    .slice(0, 30)
    .filter((l) => /^\s*\d+[\.\)]\s+\S/.test(l)).length;
  if (numberedCount >= 3) {
    return "numbered_steps";
  }

  return "prose";
}

/**
 * Retorna o bloco de instrução a ser injetado ANTES do conteúdo do documento
 * no prompt do input-validator, de acordo com o formato detectado.
 */
export function getFormatInstruction(format: FlowchartFormat): string {
  switch (format) {
    case "mermaid":
      return "[INSTRUÇÃO: O trecho abaixo é código Mermaid. " +
        "Interprete cada nó como uma etapa do processo, na ordem de conexão das setas. " +
        "Nós com formato {Decisão?} são gateways — liste os dois caminhos (verdadeiro/falso). " +
        "Preserve a sequência exata ao montar a descrição.]";

    case "bpmn_xml":
    case "drawio_xml":
      return "[INSTRUÇÃO: O trecho abaixo é XML de diagrama de processo (BPMN/draw.io). " +
        "Extraia os FlowNodes/Tasks na ordem das sequenceFlows/edges. " +
        "Identifique Gateways e seus caminhos condicionais. " +
        "Ignore tags de layout (posição, cor, fonte).]";

    case "numbered_steps":
      return "[INSTRUÇÃO: O trecho abaixo já é uma sequência numerada de etapas. " +
        "Preserve rigorosamente a ordem numérica. " +
        "Cada número = uma etapa do fluxo na descrição consolidada.]";

    case "transcribed_flowchart":
      return "[INSTRUÇÃO: O trecho abaixo é uma transcrição estruturada de um fluxograma visual. " +
        "As seções GATILHO, ETAPAS, DECISÕES, EXCEÇÕES e CRITÉRIO DE FIM já estão identificadas. " +
        "Use-as diretamente para montar a descrição — não reinterprete, apenas consolide.]";

    case "meeting_transcript":
      return "[INSTRUÇÃO: Transcrição de REUNIÃO com falantes identificados. " +
        "Priorize falas do analista/expert que DESCREVE o processo. " +
        "Extraia: gatilho, atividades (verbo infinitivo), gateways REAIS (pergunta?), atores, sistemas. " +
        "Condicionais na fala ('se sim') NÃO transformam a próxima ação em gateway. " +
        "Preserve ordem cronológica das falas.]";

    case "prose":
    default:
      return "[INSTRUÇÃO: O trecho abaixo é um documento de processo em texto. " +
        "Procure seções chamadas 'Fluxo', 'Procedimento', 'Sequência de Passos', 'Etapas', 'Atividades' ou similares. " +
        "Extraia o gatilho inicial, cada etapa em ordem, atores responsáveis, " +
        "sistemas mencionados, desvios/exceções e critério de fim. " +
        "Se houver numeração de etapas, preserve a ordem. " +
        "Não invente informação — use apenas o que está no documento.]";
  }
}
