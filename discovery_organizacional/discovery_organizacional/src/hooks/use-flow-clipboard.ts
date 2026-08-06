"use client";

import { useEffect, useRef } from "react";
import {
  remapPastedSelection,
  type ClipboardEdge,
  type ClipboardNode,
} from "@/lib/flowchart/flow-clipboard";

interface ClipboardPayload {
  nodes: ClipboardNode[];
  edges: ClipboardEdge[];
}

interface Options {
  getGraph: () => { nodes: ClipboardNode[]; edges: ClipboardEdge[] };
  onPaste: (result: { nodes: ClipboardNode[]; edges: ClipboardEdge[] }) => void;
  isActiveRef: React.RefObject<boolean>;
}

function isEditableTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || el.isContentEditable;
}

/**
 * Copy/paste in-memory via window events — só ativo quando mouse está sobre o canvas.
 */
export function useFlowClipboard({
  getGraph,
  onPaste: onPasteSelection,
  isActiveRef,
}: Options): void {
  const clipboardRef = useRef<ClipboardPayload | null>(null);

  useEffect(() => {
    function onCopy(e: ClipboardEvent) {
      if (!isActiveRef.current) return;
      if (isEditableTarget(e.target)) return;

      const { nodes, edges } = getGraph();
      const selectedNodes = nodes.filter((n) => n.selected);
      if (selectedNodes.length === 0) return;

      e.preventDefault();
      const selectedIds = new Set(selectedNodes.map((n) => n.id));
      clipboardRef.current = {
        nodes: selectedNodes,
        edges: edges.filter(
          (edge) =>
            selectedIds.has(edge.source) && selectedIds.has(edge.target)
        ),
      };
    }

    function onPaste(e: ClipboardEvent) {
      if (!isActiveRef.current) return;
      if (isEditableTarget(e.target)) return;

      const payload = clipboardRef.current;
      if (!payload || payload.nodes.length === 0) return;

      e.preventDefault();
      try {
        const remapped = remapPastedSelection(payload.nodes, payload.edges);
        if (remapped.nodes.length === 0) return;
        onPasteSelection(remapped);
      } catch (err) {
        console.error("[use-flow-clipboard]", err);
      }
    }

    window.addEventListener("copy", onCopy);
    window.addEventListener("paste", onPaste);
    return () => {
      window.removeEventListener("copy", onCopy);
      window.removeEventListener("paste", onPaste);
    };
  }, [getGraph, onPasteSelection, isActiveRef]);
}
