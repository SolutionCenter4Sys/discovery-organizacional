"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ImportProgressEvent, ImportStageId } from "@/lib/import/import-progress";
import { toProgressEvent } from "@/lib/import/import-progress";
import { advanceSmoothImportProgress } from "@/lib/import/import-progress-smooth";

export interface ImportProgressUiState {
  active: boolean;
  percent: number;
  stage: ImportStageId | null;
  stageLabel: string;
  failed: boolean;
  error: string | null;
  errorDetails: Array<{ message: string; nodeId?: string; code?: string }>;
}

const INITIAL: ImportProgressUiState = {
  active: false,
  percent: 0,
  stage: null,
  stageLabel: "",
  failed: false,
  error: null,
  errorDetails: [],
};

export function useImportProgressUi(options?: { includePersist?: boolean }) {
  const includePersist = options?.includePersist ?? true;
  const [state, setState] = useState<ImportProgressUiState>(INITIAL);

  const targetPercentRef = useRef(0);
  const displayPercentRef = useRef(0);
  const failedRef = useRef(false);
  const activeRef = useRef(false);
  const lastRealEventRef = useRef(0);
  const lastServerEventRef = useRef<ImportProgressEvent | null>(null);
  const displayStageRef = useRef<ImportStageId | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastTickRef = useRef(0);

  const syncDisplay = useCallback(
    (displayPercent: number, stageId: ImportStageId, stageLabel: string) => {
      displayPercentRef.current = displayPercent;
      setState((prev) => ({
        ...prev,
        percent: displayPercent,
        stage: stageId,
        stageLabel,
      }));
    },
    []
  );

  const applyTarget = useCallback((event: ImportProgressEvent) => {
    const nextTarget = Math.max(targetPercentRef.current, event.percent);
    targetPercentRef.current = nextTarget;
    lastRealEventRef.current = performance.now();
    lastServerEventRef.current = event;
    activeRef.current = true;
    failedRef.current = false;

    setState((prev) => ({
      ...prev,
      active: true,
      failed: false,
      error: null,
      errorDetails: [],
    }));
  }, []);

  useEffect(() => {
    if (!state.active || state.failed) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    lastTickRef.current = performance.now();

    const tick = (now: number) => {
      if (!activeRef.current || failedRef.current) return;

      const deltaMs = Math.min(now - lastTickRef.current, 80);
      lastTickRef.current = now;

      const result = advanceSmoothImportProgress(
        {
          displayPercent: displayPercentRef.current,
          targetPercent: targetPercentRef.current,
          targetStageId: lastServerEventRef.current?.stage ?? null,
          failed: failedRef.current,
          active: activeRef.current,
          includePersist,
        },
        deltaMs
      );

      const stageChanged = result.displayStageId !== displayStageRef.current;
      if (result.displayPercent !== displayPercentRef.current || stageChanged) {
        displayStageRef.current = result.displayStageId;
        const server = lastServerEventRef.current;
        const label =
          server &&
          result.displayStageId === server.stage &&
          result.displayPercent <= targetPercentRef.current + 0.5
            ? server.label
            : result.displayLabel;
        syncDisplay(result.displayPercent, result.displayStageId, label);
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    };
  }, [state.active, state.failed, includePersist, syncDisplay]);

  const begin = useCallback(
    (stageId: ImportStageId = "upload") => {
      const event = toProgressEvent(stageId);
      targetPercentRef.current = event.percent;
      displayPercentRef.current = 0;
      failedRef.current = false;
      activeRef.current = true;
      lastRealEventRef.current = performance.now();
      lastServerEventRef.current = event;
      displayStageRef.current = event.stage;
      setState({
        active: true,
        percent: 0,
        stage: event.stage,
        stageLabel: event.label,
        failed: false,
        error: null,
        errorDetails: [],
      });
    },
    []
  );

  const onProgress = useCallback(
    (event: ImportProgressEvent) => {
      applyTarget(event);
    },
    [applyTarget]
  );

  const succeed = useCallback(() => {
    const done = toProgressEvent("complete");
    targetPercentRef.current = done.percent;
    lastServerEventRef.current = done;
    lastRealEventRef.current = performance.now();
    activeRef.current = true;
    failedRef.current = false;
    setState((prev) => ({
      ...prev,
      active: true,
      failed: false,
      error: null,
    }));
  }, []);

  const fail = useCallback(
    (
      message: string,
      details: Array<{ message: string; nodeId?: string; code?: string }> = []
    ) => {
      failedRef.current = true;
      activeRef.current = true;
      setState((prev) => ({
        ...prev,
        active: true,
        failed: true,
        error: message,
        errorDetails: details,
      }));
    },
    []
  );

  const reset = useCallback(() => {
    targetPercentRef.current = 0;
    displayPercentRef.current = 0;
    failedRef.current = false;
    activeRef.current = false;
    lastServerEventRef.current = null;
    displayStageRef.current = null;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setState(INITIAL);
  }, []);

  return { state, begin, onProgress, succeed, fail, reset };
}
