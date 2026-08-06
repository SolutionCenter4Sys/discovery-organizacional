"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  type ReactNode,
} from "react";
import {
  useNodeHandleVisibility,
  type NodeHandleVisibilityEvents,
} from "@/hooks/use-node-handle-visibility";
import type { HandleVisibilityEvent } from "@/lib/flowchart/handle-visibility";

interface NodeVisibilityController {
  dispatch: (event: HandleVisibilityEvent) => void;
}

interface HandleVisibilityContextValue {
  registerNode: (
    nodeId: string,
    controller: NodeVisibilityController
  ) => () => void;
  pinNode: (nodeId: string) => void;
  unpinNode: () => void;
}

const HandleVisibilityContext = createContext<HandleVisibilityContextValue | null>(
  null
);

export function HandleVisibilityProvider({ children }: { children: ReactNode }) {
  const registryRef = useRef<Map<string, NodeVisibilityController>>(new Map());
  const pinnedNodeIdRef = useRef<string | null>(null);

  const registerNode = useCallback(
    (nodeId: string, controller: NodeVisibilityController) => {
      registryRef.current.set(nodeId, controller);
      return () => {
        registryRef.current.delete(nodeId);
      };
    },
    []
  );

  const pinNode = useCallback((nodeId: string) => {
    pinnedNodeIdRef.current = nodeId;
    registryRef.current.get(nodeId)?.dispatch("connectionDragStart");
  }, []);

  const unpinNode = useCallback(() => {
    const pinnedId = pinnedNodeIdRef.current;
    if (pinnedId) {
      registryRef.current.get(pinnedId)?.dispatch("connectionDragEnd");
    }
    pinnedNodeIdRef.current = null;
  }, []);

  const value = useMemo(
    () => ({ registerNode, pinNode, unpinNode }),
    [registerNode, pinNode, unpinNode]
  );

  return (
    <HandleVisibilityContext.Provider value={value}>
      {children}
    </HandleVisibilityContext.Provider>
  );
}

export function useHandleVisibilityPin(): HandleVisibilityContextValue {
  const ctx = useContext(HandleVisibilityContext);
  if (!ctx) {
    throw new Error("useHandleVisibilityPin must be used within HandleVisibilityProvider");
  }
  return ctx;
}

export function useNodeHandleVisibilityBinding(
  nodeId: string
): { showHandles: boolean; events: NodeHandleVisibilityEvents } {
  const { registerNode } = useHandleVisibilityPin();
  return useNodeHandleVisibility(nodeId, registerNode);
}
