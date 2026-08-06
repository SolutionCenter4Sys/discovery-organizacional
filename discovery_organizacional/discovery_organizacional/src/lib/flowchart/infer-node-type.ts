/**
 * Heurística de inferência de `FlowNodeType` para fluxos legados que vieram
 * só com Mermaid sem `classDef`. Usada na migração inicial.
 */
import type { FlowNodeType } from "@/types";
import type { BpmNodeType } from "@/lib/mermaid-bpm";

const START_KEYWORDS = [
  "início",
  "inicio",
  "start",
  "recebido",
  "iniciado",
  "criado",
];

const END_KEYWORDS = [
  "fim",
  "end",
  "concluído",
  "concluido",
  "finalizado",
  "encerrado",
  "rejeitado",
  "cancelado",
];

/** Evita falso positivo: "final" contém substring "fim". */
function matchesKeyword(label: string, keyword: string): boolean {
  if (keyword === "fim") {
    return /\bfim\b/.test(label) || /\bencerrad/.test(label);
  }
  return label.includes(keyword);
}

/** Mapeia o tipo BPM extraído do Mermaid para o tipo do React Flow. */
export function bpmTypeToFlowType(
  bpmType: BpmNodeType,
  label: string
): FlowNodeType {
  const lower = label.trim().toLowerCase();

  switch (bpmType) {
    case "event": {
      if (START_KEYWORDS.some((kw) => lower.includes(kw))) return "start";
      if (END_KEYWORDS.some((kw) => matchesKeyword(lower, kw))) return "end";
      // Evento genérico (ex.: "Pedido recebido") cai como start por default.
      return "start";
    }
    case "decision":
      return "decision";
    case "subprocess":
      return "subprocess";
    case "system":
      return "system";
    case "data":
      return "data";
    case "activity":
      return "action";
    default: {
      const exhaustive: never = bpmType;
      void exhaustive;
      return "action";
    }
  }
}
