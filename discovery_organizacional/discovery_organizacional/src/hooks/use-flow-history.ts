"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useKeyPress } from "@xyflow/react";
import {
  canRedo as canRedoStack,
  canUndo as canUndoStack,
  pushSnapshot,
  redo as redoStack,
  undo as undoStack,
  type FlowSnapshot,
} from "@/lib/flowchart/flow-history";

interface Options {
  getSnapshot: () => FlowSnapshot;
  applySnapshot: (snap: FlowSnapshot) => void;
  maxPast?: number;
  debounceMs?: number;
}

interface Result {
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  recordSnapshot: (immediate?: boolean) => void;
  isApplyingHistoryRef: React.RefObject<boolean>;
}

function isHistoryShortcutBlocked(target: HTMLElement | null): boolean {
  if (!target) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  if (target.isContentEditable) return true;
  if (target.closest(".ProseMirror")) return true;
  return false;
}

/**
 * Histórico undo/redo integrado ao canvas — push debounced ou imediato em eventos discretos.
 */
export function useFlowHistory({
  getSnapshot,
  applySnapshot,
  maxPast = 50,
  debounceMs = 300,
}: Options): Result {
  const [past, setPast] = useState<FlowSnapshot[]>([]);
  const [future, setFuture] = useState<FlowSnapshot[]>([]);
  const isApplyingHistoryRef = useRef(false);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const pushCurrent = useCallback(() => {
    if (isApplyingHistoryRef.current) return;
    try {
      const snap = getSnapshot();
      setPast((prev) => pushSnapshot(prev, snap, maxPast));
      setFuture([]);
    } catch (err) {
      console.error("[use-flow-history]", err);
    }
  }, [getSnapshot, maxPast]);

  const recordSnapshot = useCallback(
    (immediate = false) => {
      if (isApplyingHistoryRef.current) return;
      if (immediate) {
        if (debounceTimerRef.current) {
          clearTimeout(debounceTimerRef.current);
          debounceTimerRef.current = null;
        }
        pushCurrent();
        return;
      }
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = setTimeout(() => {
        debounceTimerRef.current = null;
        pushCurrent();
      }, debounceMs);
    },
    [debounceMs, pushCurrent]
  );

  const undo = useCallback(() => {
    if (!canUndoStack(past)) return;
    isApplyingHistoryRef.current = true;
    try {
      const current = getSnapshot();
      const result = undoStack(past, future, current);
      if (result.current === null) return;
      setPast(result.past);
      setFuture(result.future);
      applySnapshot(result.current);
    } catch (err) {
      console.error("[use-flow-history]", err);
    } finally {
      isApplyingHistoryRef.current = false;
    }
  }, [past, future, getSnapshot, applySnapshot]);

  const redo = useCallback(() => {
    if (!canRedoStack(future)) return;
    isApplyingHistoryRef.current = true;
    try {
      const current = getSnapshot();
      const result = redoStack(past, future, current);
      if (result.current === null) return;
      setPast(result.past);
      setFuture(result.future);
      applySnapshot(result.current);
    } catch (err) {
      console.error("[use-flow-history]", err);
    } finally {
      isApplyingHistoryRef.current = false;
    }
  }, [past, future, getSnapshot, applySnapshot]);

  const undoPressed = useKeyPress(["Meta+z", "Control+z"]);
  const redoPressed = useKeyPress(["Control+y", "Meta+Shift+z"]);

  useEffect(() => {
    if (!undoPressed) return;
    const target = document.activeElement as HTMLElement | null;
    if (isHistoryShortcutBlocked(target)) return;
    undo();
  }, [undoPressed, undo]);

  useEffect(() => {
    if (!redoPressed) return;
    const target = document.activeElement as HTMLElement | null;
    if (isHistoryShortcutBlocked(target)) return;
    redo();
  }, [redoPressed, redo]);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, []);

  return {
    undo,
    redo,
    canUndo: canUndoStack(past),
    canRedo: canRedoStack(future),
    recordSnapshot,
    isApplyingHistoryRef,
  };
}
