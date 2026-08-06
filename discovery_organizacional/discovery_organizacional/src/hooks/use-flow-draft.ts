"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactFlowJson } from "@/types";
import { saveFlowchartDraft } from "@/lib/supabase-queries";
import { migrateReactFlowJson } from "@/lib/flowchart/migrate-reactflow-json";
import { hasSemanticDiff } from "@/lib/flowchart/semantic-diff";
import {
  isFlowDraftDirty,
  readStoredDraft,
  removeStoredDraft,
  writeStoredDraft,
  type StoredDraft,
} from "./flow-draft-utils";

export { isFlowDraftDirty } from "./flow-draft-utils";

export type DraftStatus = "idle" | "saving" | "saved" | "error";

interface Options {
  processId: string;
  json: ReactFlowJson | null;
  baselineJson: ReactFlowJson | null;
  /** Versão publicada ativa — chave do prompt de rascunho local (RF-D3). */
  flowchartVersion?: number;
  systems?: string[];
  debounceMs?: number;
  enabled?: boolean;
}

interface Result {
  isDirty: boolean;
  status: DraftStatus;
  lastLocalSaveAt: number | null;
  statusLabel: string | null;
  saveLocal: () => void;
  saveShared: () => Promise<void>;
  clearDraft: () => void;
  cancelDebounce: () => void;
  restoreLocalDraft: () => import("./flow-draft-utils").StoredDraft | null;
  dismissLocalDraftPrompt: () => void;
  showLocalDraftPrompt: boolean;
}

/**
 * Rascunho local (localStorage) + opção de compartilhar no servidor.
 * Não persiste na versão oficial — publicação via POST /publish.
 */
export function useFlowDraft({
  processId,
  json,
  baselineJson,
  flowchartVersion,
  systems = [],
  debounceMs = 2000,
  enabled = true,
}: Options): Result {
  const [status, setStatus] = useState<DraftStatus>("idle");
  const [lastLocalSaveAt, setLastLocalSaveAt] = useState<number | null>(null);
  const [showLocalDraftPrompt, setShowLocalDraftPrompt] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const suppressPersistUntilRef = useRef(0);
  const promptCheckedKeyRef = useRef<string | null>(null);

  const cancelDebounce = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!enabled || !baselineJson) return;
    const checkKey = `${processId}:${flowchartVersion ?? "v0"}`;
    if (promptCheckedKeyRef.current === checkKey) return;
    promptCheckedKeyRef.current = checkKey;

    const stored = readStoredDraft(processId);
    if (!stored) return;
    if (stored.updatedAt <= Date.now() - 7 * 24 * 60 * 60 * 1000) return;
    if (!hasSemanticDiff(stored.json, baselineJson)) return;

    // eslint-disable-next-line react-hooks/set-state-in-effect -- detectar rascunho local no mount
    setShowLocalDraftPrompt(true);
  }, [processId, flowchartVersion, enabled, baselineJson]);

  const isDirty = isFlowDraftDirty(json, baselineJson, enabled);

  const persistLocal = useCallback(
    (payload: ReactFlowJson) => {
      const now = Date.now();
      writeStoredDraft(processId, { json: payload, updatedAt: now });
      setLastLocalSaveAt(now);
      setStatus("saved");
    },
    [processId]
  );

  useEffect(() => {
    if (!enabled || !json || !isDirty) return;
    if (Date.now() < suppressPersistUntilRef.current) return;

    cancelDebounce();
    timerRef.current = setTimeout(() => {
      if (Date.now() < suppressPersistUntilRef.current) return;
      persistLocal(json);
    }, debounceMs);

    return () => {
      cancelDebounce();
    };
  }, [json, enabled, isDirty, debounceMs, persistLocal, cancelDebounce]);

  useEffect(() => {
    if (!isDirty) return;

    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "Alterações não publicadas serão perdidas.";
    };

    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirty]);

  const saveLocal = useCallback(() => {
    if (!json) return;
    cancelDebounce();
    persistLocal(json);
  }, [json, persistLocal, cancelDebounce]);

  const saveShared = useCallback(async () => {
    if (!json) return;
    setStatus("saving");
    try {
      saveLocal();
      await saveFlowchartDraft(processId, {
        reactflow_json: json,
        systems,
        shared: true,
      });
      setStatus("saved");
    } catch (err) {
      console.error("[use-flow-draft] saveShared", err);
      setStatus("error");
      throw err;
    }
  }, [json, processId, systems, saveLocal]);

  const clearDraft = useCallback(() => {
    cancelDebounce();
    suppressPersistUntilRef.current = Date.now() + 150;
    removeStoredDraft(processId);
    setLastLocalSaveAt(null);
    setStatus("idle");
    setShowLocalDraftPrompt(false);
  }, [processId, cancelDebounce]);

  const restoreLocalDraft = useCallback((): StoredDraft | null => {
    const draft = readStoredDraft(processId);
    if (!draft) return null;
    return {
      ...draft,
      json: migrateReactFlowJson(draft.json),
    };
  }, [processId]);

  const dismissLocalDraftPrompt = useCallback(() => {
    setShowLocalDraftPrompt(false);
  }, []);

  const statusLabel = isDirty
    ? "Alterações não publicadas"
    : "Sincronizado";

  return {
    isDirty,
    status,
    lastLocalSaveAt,
    statusLabel,
    saveLocal,
    saveShared,
    clearDraft,
    cancelDebounce,
    restoreLocalDraft,
    dismissLocalDraftPrompt,
    showLocalDraftPrompt,
  };
}
