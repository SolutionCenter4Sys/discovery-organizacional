"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  createFlowComment,
  deleteFlowComment,
  listFlowComments,
  updateFlowComment,
} from "@/lib/supabase-queries";
import type {
  CommentType,
  FlowNodeComment,
  FlowReference,
} from "@/types";

interface Options {
  processId: string;
  flowchartId: string;
  enabled?: boolean;
}

interface Result {
  comments: FlowNodeComment[];
  countByNode: Record<string, number>;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  createComment: (input: {
    node_id: string | null;
    text: string;
    type?: CommentType | null;
    references_jsonb?: FlowReference[];
  }) => Promise<FlowNodeComment>;
  updateComment: (
    commentId: string,
    patch: {
      text?: string;
      type?: CommentType | null;
      references_jsonb?: FlowReference[];
    }
  ) => Promise<FlowNodeComment>;
  deleteComment: (commentId: string) => Promise<void>;
}

/**
 * Hook que carrega e mantém em memória os comentários do fluxo ativo
 * (Feature 02.03). Aplica updates otimistas em create/update/delete.
 *
 * `countByNode` é derivado para alimentar o badge nos node-types do React Flow.
 */
export function useNodeComments({
  processId,
  flowchartId,
  enabled = true,
}: Options): Result {
  const [comments, setComments] = useState<FlowNodeComment[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!enabled || !flowchartId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await listFlowComments(processId);
      setComments(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [enabled, flowchartId, processId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const createCommentFn = useCallback(
    async (input: {
      node_id: string | null;
      text: string;
      type?: CommentType | null;
      references_jsonb?: FlowReference[];
    }) => {
      const created = await createFlowComment(processId, input);
      setComments((prev) => [...prev, created]);
      return created;
    },
    [processId]
  );

  const updateCommentFn = useCallback(
    async (
      commentId: string,
      patch: {
        text?: string;
        type?: CommentType | null;
        references_jsonb?: FlowReference[];
      }
    ) => {
      const updated = await updateFlowComment(processId, commentId, patch);
      setComments((prev) =>
        prev.map((c) => (c.id === commentId ? updated : c))
      );
      return updated;
    },
    [processId]
  );

  const deleteCommentFn = useCallback(
    async (commentId: string) => {
      await deleteFlowComment(processId, commentId);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
    },
    [processId]
  );

  const countByNode = useMemo(() => {
    const map: Record<string, number> = {};
    for (const c of comments) {
      if (!c.node_id) continue;
      map[c.node_id] = (map[c.node_id] ?? 0) + 1;
    }
    return map;
  }, [comments]);

  return {
    comments,
    countByNode,
    loading,
    error,
    refresh,
    createComment: createCommentFn,
    updateComment: updateCommentFn,
    deleteComment: deleteCommentFn,
  };
}
