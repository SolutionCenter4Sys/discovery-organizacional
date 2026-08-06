"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  createHandleVisibilityState,
  HIDE_DELAY_MS,
  reduceHandleVisibility,
  type HandleVisibilityEvent,
  type HandleVisibilityState,
} from "@/lib/flowchart/handle-visibility";

export interface NodeHandleVisibilityEvents {
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  onHandleMouseEnter: () => void;
}

interface NodeVisibilityController {
  dispatch: (event: HandleVisibilityEvent) => void;
}

export function useNodeHandleVisibility(
  nodeId: string,
  registerNode: (
    nodeId: string,
    controller: NodeVisibilityController
  ) => () => void
): { showHandles: boolean; events: NodeHandleVisibilityEvents } {
  const [state, setState] = useState<HandleVisibilityState>(
    createHandleVisibilityState
  );
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pointerInsideRef = useRef(false);
  const scheduleHideRef = useRef<() => void>(() => {});

  const clearHideTimer = useCallback(() => {
    if (hideTimerRef.current !== null) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const dispatch = useCallback((event: HandleVisibilityEvent) => {
    setState((prev) => {
      let next = reduceHandleVisibility(prev, event);
      if (event === "connectionDragEnd" && pointerInsideRef.current) {
        next = reduceHandleVisibility(next, "pointerEnter");
      }
      return next;
    });
    if (event === "connectionDragEnd" && !pointerInsideRef.current) {
      scheduleHideRef.current();
    }
  }, []);

  useEffect(() => {
    const unregister = registerNode(nodeId, { dispatch });
    return () => {
      unregister();
      clearHideTimer();
    };
  }, [nodeId, registerNode, dispatch, clearHideTimer]);

  const scheduleHide = useCallback(() => {
    clearHideTimer();
    hideTimerRef.current = setTimeout(() => {
      hideTimerRef.current = null;
      dispatch("hideTimeoutFired");
    }, HIDE_DELAY_MS);
  }, [clearHideTimer, dispatch]);

  useEffect(() => {
    scheduleHideRef.current = scheduleHide;
  }, [scheduleHide]);

  const onMouseEnter = useCallback(() => {
    pointerInsideRef.current = true;
    clearHideTimer();
    dispatch("pointerEnter");
  }, [clearHideTimer, dispatch]);

  const onMouseLeave = useCallback(() => {
    pointerInsideRef.current = false;
    dispatch("pointerLeave");
    scheduleHide();
  }, [dispatch, scheduleHide]);

  const onHandleMouseEnter = useCallback(() => {
    pointerInsideRef.current = true;
    clearHideTimer();
    dispatch("handlePointerEnter");
  }, [clearHideTimer, dispatch]);

  return {
    showHandles: state.visible,
    events: { onMouseEnter, onMouseLeave, onHandleMouseEnter },
  };
}
