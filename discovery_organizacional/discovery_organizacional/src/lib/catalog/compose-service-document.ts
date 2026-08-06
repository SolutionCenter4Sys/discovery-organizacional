import { createHash } from "crypto";
import type { CatalogService, CatalogSlaUnidade } from "@/types/catalog";
import { formatSla } from "@/lib/catalog/sla";

export const EMBEDDING_MODEL = "text-embedding-3-small";
export const EMBEDDING_DIMENSIONS = 1536;

export interface ComposeInput {
  nome: string;
  tipo_servico: string;
  area_name?: string | null;
  entregavel_valor?: string | null;
  deliverable_names?: string[];
  descricao?: string;
  complexidade?: string | null;
  complexidade_label?: string | null;
  frases_gatilho?: string[];
  sla_text?: string | null;
  sla_valor?: number | null;
  sla_unidade?: CatalogSlaUnidade | null;
  system_names?: string[];
  process_names?: string[];
  parent_nome?: string | null;
}

export interface ComposedDocument {
  text: string;
  hash: string;
}

function formatSlaLine(input: ComposeInput): string {
  const tipado =
    input.sla_valor != null && input.sla_unidade != null
      ? formatSla(input.sla_valor, input.sla_unidade)
      : "";
  const notes = input.sla_text?.trim() ?? "";
  if (tipado && notes) return `${tipado} (${notes})`;
  if (tipado) return tipado;
  return notes;
}

/** Campos que alimentam o documento composto (hash). */
export function composeServiceDocument(input: ComposeInput): ComposedDocument {
  const entregaveis =
    (input.deliverable_names ?? []).filter(Boolean).join(" | ") ||
    input.entregavel_valor ||
    "";
  const lines = [
    `Serviço: ${input.nome}`,
    `Tipo: ${input.tipo_servico}`,
    `Área: ${input.area_name ?? ""}`,
    `Pai: ${input.parent_nome ?? ""}`,
    `Entregável: ${input.entregavel_valor ?? ""}`,
    `Entregáveis: ${entregaveis}`,
    `Descrição: ${input.descricao ?? ""}`,
    `Complexidade: ${input.complexidade_label ?? ""} (${input.complexidade ?? ""})`,
    `Sistemas: ${(input.system_names ?? []).join(", ")}`,
    `Processos AS-IS: ${(input.process_names ?? []).join(", ")}`,
    `Palavras-chave: ${(input.frases_gatilho ?? []).join(" | ")}`,
    `SLA: ${formatSlaLine(input)}`,
  ];
  const text = lines.join("\n").trim();
  const hash = createHash("sha256").update(text).digest("hex");
  return { text, hash };
}

export function composeFromCatalogService(
  service: CatalogService,
  extras?: { system_names?: string[]; process_names?: string[] }
): ComposedDocument {
  return composeServiceDocument({
    nome: service.nome,
    tipo_servico: service.tipo_servico,
    area_name: service.area_name,
    entregavel_valor: service.entregavel_valor,
    deliverable_names: (service.deliverables ?? []).map((d) => d.nome),
    descricao: service.descricao,
    complexidade: service.complexidade,
    complexidade_label: service.complexidade_label,
    frases_gatilho: service.frases_gatilho,
    sla_text: service.sla_text,
    sla_valor: service.sla_valor,
    sla_unidade: service.sla_unidade,
    parent_nome: service.parent_nome,
    system_names: extras?.system_names,
    process_names: extras?.process_names,
  });
}
