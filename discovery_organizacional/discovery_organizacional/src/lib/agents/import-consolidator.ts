/**
 * Agente de consolidação pós-importação visual.
 *
 * Gera descrição AS-IS de negócio, atores e sistemas a partir do fluxograma
 * importado (Mermaid + metadados estruturados dos nós). Não altera o grafo.
 */
import { callJsonAgent } from "./openai-client";
import type { ConsolidatedInput } from "@/types";
import {
  buildFallbackDescription,
  extractFlowMetadata,
} from "@/lib/import/extract-flow-metadata";
import type { ReactFlowJson } from "@/types";

export interface ImportConsolidatorInput {
  mermaid: string;
  json: ReactFlowJson;
  sourceLabel: string;
  sourceKind: "file" | "miro";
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

function mergeLists(...lists: string[][]): string[] {
  return dedupe(lists.flat());
}

export async function runImportConsolidator(
  input: ImportConsolidatorInput
): Promise<ConsolidatedInput> {
  const metadata = extractFlowMetadata(input.json);

  const sources: ConsolidatedInput["sources"] = [
    {
      kind: "document",
      label: input.sourceLabel,
    },
  ];

  const fallback: ConsolidatedInput = {
    description: buildFallbackDescription(metadata),
    systems: metadata.systems,
    actors: metadata.actors,
    triggers: metadata.triggers,
    sources,
  };

  if (metadata.orderedSteps.length === 0) {
    return fallback;
  }

  try {
    const systemPrompt = `Você é um analista de processos especializado em BPM.
Sua tarefa é descrever o processo AS-IS (como é hoje) com base exclusivamente no fluxograma importado.

Você NÃO inventa etapas, atores ou sistemas que não estejam no fluxograma.
Use linguagem de negócio em pt-BR, em prosa coesa (não lista numerada seca).

A descrição DEVE conter:
1. Gatilho ou contexto de início (quando aplicável)
2. Sequência das etapas em ordem lógica do fluxo
3. Decisões e seus caminhos alternativos
4. Critério de encerramento ou resultado final

Extraia atores (papéis humanos) e sistemas (softwares/ferramentas) mencionados nos nós ou metadados.`;

    const userPrompt = `Fluxograma importado de: ${input.sourceLabel}

## Mermaid (flowchart LR)
\`\`\`
${input.mermaid.slice(0, 12000)}
\`\`\`

## Metadados estruturados
${JSON.stringify(metadata, null, 2).slice(0, 8000)}

## Tarefa

Retorne APENAS um JSON válido (sem markdown):

{
  "description": "Descrição AS-IS consolidada em prosa, pt-BR, baseada somente no fluxograma acima.",
  "systems": ["sistemas identificados no fluxo"],
  "actors": ["papéis humanos envolvidos"],
  "triggers": ["gatilhos de início, se identificáveis"]
}

Regras:
- Deduplicar listas.
- Se não houver ator/sistema/gatilho explícito, retorne array vazio para esse campo.
- Não mencione 'importado' ou o nome do arquivo na descrição — descreva o processo em si.`;

    const result = await callJsonAgent<{
      description?: string;
      systems?: string[];
      actors?: string[];
      triggers?: string[];
    }>({ systemPrompt, userPrompt, temperature: 0.1, maxTokens: 2500 });

    const description = (result.description ?? "").trim();
    if (!description) return fallback;

    return {
      description,
      systems: mergeLists(metadata.systems, result.systems ?? []),
      actors: mergeLists(metadata.actors, result.actors ?? []),
      triggers: mergeLists(metadata.triggers, result.triggers ?? []),
      sources,
    };
  } catch (err) {
    console.warn("[import-consolidator] Falha no agente, usando fallback heurístico:", err);
    return fallback;
  }
}
