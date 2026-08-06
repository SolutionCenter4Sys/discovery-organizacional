"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactFlowJson } from "@/types";
import { persistFlowAutosave } from "./flow-autosave-persist";

export type AutosaveStatus = "idle" | "saving" | "saved" | "error" | "conflict";

export interface AutosaveConflictPayload {
  error?: string;
  current_generation: number;
  reactflow_json?: ReactFlowJson | null;
}

interface Options {
  processId: string;
  json: ReactFlowJson | null;
  /** Tempo de debounce em ms — default 1s (alinhado ao plano F1). */
  debounceMs?: number;
  /** Quando false, desliga o auto-save (útil durante migração). */
  enabled?: boolean;
  /** Generation inicial do servidor (edit_generation da versão ativa). */
  initialGeneration?: number;
  onConflict?: (payload: AutosaveConflictPayload) => void;
  /** Incrementar após reload externo para não re-salvar JSON já persistido. */
  baselineRevision?: number;
}

interface Result {
  status: AutosaveStatus;
  label: string | null;
  /** Última gravação bem-sucedida (Date.now). */
  lastSavedAt: number | null;
  /** Força um save imediato (ignora debounce). */
  flush: () => Promise<void>;
  /** Após conflito 409: usa generation do servidor e tenta salvar de novo. */
  flushWithGeneration: (generation: number) => Promise<void>;
  /** Retry após erro de rede. */
  retry: () => Promise<void>;
}

/**
 * Auto-save com debounce do `reactflow_json` da versão ativa.
 * Faz PUT em /api/processes/[id]/flowchart/reactflow com expected_generation.
 */
export function useFlowAutosave({
  processId,
  json,
  debounceMs = 1000,
  enabled = true,
  initialGeneration = 0,
  onConflict,
  baselineRevision = 0,
}: Options): Result {
  const [status, setStatus] = useState<AutosaveStatus>("idle");
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastJsonRef = useRef<string | null>(null);
  const pendingRef = useRef<ReactFlowJson | null>(null);
  const serverGenerationRef = useRef(initialGeneration);
  const abortRef = useRef<AbortController | null>(null);
  const onConflictRef = useRef(onConflict);

  useEffect(() => {
    onConflictRef.current = onConflict;
  }, [onConflict]);

  useEffect(() => {
    serverGenerationRef.current = initialGeneration;
  }, [initialGeneration]);

  useEffect(() => {
    if (json) {
      lastJsonRef.current = JSON.stringify(json);
      pendingRef.current = json;
    }
  }, [baselineRevision, json]);

  const persist = useCallback(
    async (payload: ReactFlowJson) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      const putGeneration = serverGenerationRef.current;
      setStatus("saving");

      try {
        const result = await persistFlowAutosave({
          processId,
          payload,
          generation: putGeneration,
          signal: controller.signal,
        });

        if (result.ok === false && result.kind === "aborted") {
          return;
        }

        if (result.ok === false && result.kind === "conflict") {
          setStatus("conflict");
          onConflictRef.current?.(result.payload);
          return;
        }

        if (result.ok === false) {
          throw new Error(`PUT /flowchart/reactflow falhou: ${result.status}`);
        }

        if (putGeneration !== serverGenerationRef.current) {
          return;
        }

        serverGenerationRef.current = result.edit_generation;
        setStatus("saved");
        setLastSavedAt(Date.now());
      } catch (err) {
        console.error("[use-flow-autosave]", err);
        setStatus("error");
      }
    },
    [processId]
  );

  useEffect(() => {
    if (!enabled || !json) return;
    const serialized = JSON.stringify(json);
    if (serialized === lastJsonRef.current) return;
    lastJsonRef.current = serialized;
    pendingRef.current = json;

    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      const next = pendingRef.current;
      if (next) void persist(next);
    }, debounceMs);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [json, enabled, debounceMs, persist]);

  const label: string | null =
    status === "saving"
      ? "Salvando…"
      : status === "saved" && lastSavedAt
        ? `Salvo às ${new Date(lastSavedAt).toLocaleTimeString("pt-BR", {
            hour: "2-digit",
            minute: "2-digit",
          })}`
        : status === "error"
          ? "Erro ao salvar"
          : status === "conflict"
            ? "Conflito de versão"
            : null;

  const flush = useCallback(async () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    const next = pendingRef.current ?? json;
    if (next) await persist(next);
  }, [json, persist]);

  const flushWithGeneration = useCallback(
    async (generation: number) => {
      serverGenerationRef.current = generation;
      await flush();
    },
    [flush]
  );

  const retry = useCallback(async () => {
    await flush();
  }, [flush]);

  return { status, label, lastSavedAt, flush, flushWithGeneration, retry };
}
