"use client";

import { useEffect, useMemo, useState } from "react";
import {
  lintBpmConventions,
  type BpmLintResult,
} from "@/lib/mermaid-bpm";
import { reactFlowToMermaid } from "@/lib/flowchart/reactflow-to-mermaid";
import type { ReactFlowJson } from "@/types";

interface Options {
  json: ReactFlowJson | null | undefined;
  /** Tempo de debounce em ms antes de re-rodar o linter. Default 800ms. */
  debounceMs?: number;
  enabled?: boolean;
}

interface Result {
  lint: BpmLintResult | null;
  /** True quando há ao menos um warning ou erro. */
  hasIssues: boolean;
  /** Total de warnings + erros (útil para badge). */
  totalIssues: number;
}

const EMPTY_RESULT: BpmLintResult = {
  ok: true,
  errors: [],
  warnings: [],
  nodes: [],
  edges: [],
};

/**
 * Roda o linter BPM client-side sobre o ReactFlow JSON atual e expõe
 * warnings/errors como sugestões NÃO-BLOQUEANTES. Nenhum erro detectado
 * aqui impede autosave ou publish — o linter é puramente diagnóstico.
 */
export function useBpmLintAlerts({
  json,
  debounceMs = 800,
  enabled = true,
}: Options): Result {
  const [debouncedJson, setDebouncedJson] = useState<ReactFlowJson | null>(
    json ?? null
  );

  useEffect(() => {
    if (!enabled) return;
    const timer = setTimeout(() => {
      setDebouncedJson(json ?? null);
    }, debounceMs);
    return () => clearTimeout(timer);
  }, [json, debounceMs, enabled]);

  const lint = useMemo<BpmLintResult | null>(() => {
    if (!enabled) return null;
    if (!debouncedJson || debouncedJson.nodes.length === 0) {
      return EMPTY_RESULT;
    }
    try {
      const mermaid = reactFlowToMermaid(debouncedJson);
      return lintBpmConventions(mermaid);
    } catch {
      // Linter conservador: falha de conversão = nenhum lint disponível,
      // mas nunca bloqueia o usuário.
      return null;
    }
  }, [debouncedJson, enabled]);

  const totalIssues = lint
    ? lint.errors.length + lint.warnings.length
    : 0;

  return {
    lint,
    hasIssues: totalIssues > 0,
    totalIssues,
  };
}
