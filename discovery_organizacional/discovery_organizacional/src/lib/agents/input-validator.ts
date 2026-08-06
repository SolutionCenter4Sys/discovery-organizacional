import { callJsonAgent } from "./openai-client";
import type { InputValidatorOutput, RawInputBundle } from "./types";
import { prepareDocumentContent } from "@/lib/document-chunking";
import {
  detectFlowchartFormat,
  getFormatInstruction,
} from "@/lib/detect-flowchart-format";

/**
 * Agent 1 — Input Validator
 *
 * Consolida descrições heterogêneas (Q11/Q12/Q20, documentos extraídos, texto
 * livre enviado pelo usuário) em uma estrutura canônica `ConsolidatedInput`
 * com descrição normalizada, atores e sistemas extraídos.
 *
 * Melhorias:
 * - Documentos acima de 40 000 chars passam por pré-sumarização em chunks.
 * - Detecção de formato (Mermaid, BPMN XML, draw.io, steps numerados,
 *   fluxograma transcrito de imagem) injeta instrução especializada.
 * - Prompt enriquecido para extrair gatilho, sequência ordenada e critério de fim.
 */

// ─── Agent principal ─────────────────────────────────────────────────────────

export async function runInputValidator(
  raw: RawInputBundle
): Promise<InputValidatorOutput> {
  const sources: string[] = [];
  const blocks: string[] = [];

  if (raw.q11Description?.trim()) {
    sources.push("question:Q11");
    blocks.push(`[Q11 — Descrição do processo]\n${raw.q11Description.trim()}`);
  }
  if (raw.q12PainPoints?.trim()) {
    sources.push("question:Q12");
    blocks.push(`[Q12 — Dores do processo]\n${raw.q12PainPoints.trim()}`);
  }
  if (raw.q20Exceptions?.trim()) {
    sources.push("question:Q20");
    blocks.push(`[Q20 — Exceções relatadas]\n${raw.q20Exceptions.trim()}`);
  }

  // Documentos: detecção de formato + pré-sumarização se longo
  for (const doc of raw.documentTexts) {
    if (!doc.extractedText?.trim()) continue;
    sources.push(`document:${doc.fileName}`);

    const content = await prepareDocumentContent(doc.extractedText, doc.fileName);
    const format = detectFlowchartFormat(content);
    const instruction = getFormatInstruction(format);

    blocks.push(
      `[Documento — ${doc.fileName}]\n${instruction}\n\n${content}`
    );
  }

  for (const [idx, text] of raw.freeformInputs.entries()) {
    if (text.trim()) {
      sources.push(`freeform:${idx}`);
      blocks.push(`[Descrição livre #${idx + 1}]\n${text.trim()}`);
    }
  }

  if (blocks.length === 0) {
    return {
      description: "",
      systems: [],
      actors: [],
      triggers: [],
      sources: [],
    };
  }

  const systemPrompt = `Você é um analista de processos especializado em BPM.
Sua tarefa é consolidar diferentes fontes de informação sobre um mesmo processo em uma descrição única, normalizada e estruturada.

Você NÃO inventa informação. Tudo o que aparece na saída deve ter respaldo em pelo menos uma das fontes recebidas.

Ao montar a descrição, você DEVE:
1. Identificar e incluir o GATILHO que inicia o processo.
2. Listar todas as ETAPAS em ordem sequencial, preservando a numeração quando existir.
3. Identificar cada DECISÃO/GATEWAY e seus caminhos alternativos.
4. Registrar EXCEÇÕES e desvios do fluxo principal.
5. Identificar o CRITÉRIO DE FIM (condição de encerramento do processo).
6. Respeitar as instruções de formato [INSTRUÇÃO: ...] que antecedem cada documento.

Responda em pt-BR.`;

  const userPrompt = `Abaixo estão as fontes de informação coletadas sobre o processo. Consolide-as.

${blocks.join("\n\n---\n\n")}

## Tarefa

Retorne APENAS um JSON válido (sem markdown) no formato:

{
  "description": "Descrição consolidada do processo em prosa coesa, em pt-BR. DEVE conter: (a) gatilho de início, (b) etapas em ordem com ator e sistema de cada uma, (c) decisões com seus caminhos, (d) exceções conhecidas, (e) critério de fim. Não invente — use apenas o que está nas fontes.",
  "systems": ["array de sistemas/softwares mencionados nas fontes (ex: SAP, Salesforce, e-mail, planilha Excel)"],
  "actors": ["array de papéis humanos envolvidos (ex: Analista Fiscal, Gerente, Cliente)"],
  "triggers": ["array de gatilhos que iniciam o processo"]
}

Regras:
- Liste cada sistema/ator/gatilho apenas uma vez (deduplicar).
- Use os nomes exatamente como aparecem nas fontes; só normalize maiúsculas/acentos se óbvio.
- Se uma seção não tiver informação, retorne array vazio.
- Para documentos com [INSTRUÇÃO: ...], siga a instrução específica do formato.`;

  const result = await callJsonAgent<{
    description?: string;
    systems?: string[];
    actors?: string[];
    triggers?: string[];
  }>({ systemPrompt, userPrompt, temperature: 0.1, maxTokens: 3000 });

  const description = (result.description ?? "").trim();

  // Guardrail: se o LLM retornar descrição vazia apesar de haver fontes,
  // sinaliza com uma descrição de fallback que o coherence-validator vai
  // identificar como insufficient (evita loop silencioso).
  const safeDescription =
    description.length > 0
      ? description
      : blocks
          .map((b) => b.split("\n").slice(1).join(" ").trim())
          .filter(Boolean)
          .join(" | ")
          .slice(0, 2000) || "Informação recebida mas não processável pelo agente.";

  return {
    description: safeDescription,
    systems: dedupe(result.systems ?? []),
    actors: dedupe(result.actors ?? []),
    triggers: dedupe(result.triggers ?? []),
    sources: sources.map((s) => {
      const [kind, ...rest] = s.split(":");
      const label = rest.join(":");
      if (kind === "question") return { kind: "question", label };
      if (kind === "document") return { kind: "document", label };
      return { kind: "freeform", label };
    }),
  };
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
