/**
 * Resolve consolidated_input após importação visual — preserva input existente
 * ou gera descrição AS-IS via agente.
 */
import { runImportConsolidator } from "@/lib/agents/import-consolidator";
import type { ConsolidatedInput, ReactFlowJson } from "@/types";

const PLACEHOLDER_RE = /^\(importado\s+(de|do)\s/i;

export function isPlaceholderConsolidated(
  consolidated: ConsolidatedInput | null | undefined
): boolean {
  if (!consolidated) return true;
  const desc = consolidated.description.trim();
  if (!desc) return true;
  return PLACEHOLDER_RE.test(desc);
}

export interface ResolveImportedConsolidatedInput {
  current: ConsolidatedInput | null | undefined;
  json: ReactFlowJson;
  mermaid: string;
  sourceLabel: string;
  sourceKind: "file" | "miro";
}

export async function resolveImportedConsolidated(
  input: ResolveImportedConsolidatedInput
): Promise<ConsolidatedInput> {
  if (input.current && !isPlaceholderConsolidated(input.current)) {
    return input.current;
  }

  return runImportConsolidator({
    json: input.json,
    mermaid: input.mermaid,
    sourceLabel: input.sourceLabel,
    sourceKind: input.sourceKind,
  });
}
