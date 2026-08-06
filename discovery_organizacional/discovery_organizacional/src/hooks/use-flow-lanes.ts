"use client";

import { useCallback, useEffect, useState } from "react";
import {
  createFlowLane,
  deleteFlowLane,
  listFlowLanes,
  updateFlowLane,
} from "@/lib/supabase-queries";
import type { FlowLane, LaneType } from "@/types";

interface Options {
  processId: string;
  flowchartId: string;
  enabled?: boolean;
}

interface Result {
  lanes: FlowLane[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  create: (input: {
    label: string;
    area_id?: string | null;
    order_index?: number;
    height_px?: number;
    lane_type?: LaneType;
  }) => Promise<FlowLane>;
  update: (
    laneId: string,
    patch: {
      label?: string;
      order_index?: number;
      height_px?: number;
      lane_type?: LaneType;
      area_id?: string | null;
    }
  ) => Promise<FlowLane>;
  remove: (laneId: string) => Promise<void>;
}

export function useFlowLanes({
  processId,
  flowchartId,
  enabled = true,
}: Options): Result {
  const [lanes, setLanes] = useState<FlowLane[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!enabled || !flowchartId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await listFlowLanes(processId);
      setLanes(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [enabled, flowchartId, processId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const create = useCallback(
    async (input: Parameters<Result["create"]>[0]) => {
      const created = await createFlowLane(processId, input);
      setLanes((prev) =>
        [...prev, created].sort((a, b) => a.order_index - b.order_index)
      );
      return created;
    },
    [processId]
  );

  const update = useCallback(
    async (laneId: string, patch: Parameters<Result["update"]>[1]) => {
      const updated = await updateFlowLane(processId, laneId, patch);
      setLanes((prev) =>
        prev
          .map((l) => (l.id === laneId ? updated : l))
          .sort((a, b) => a.order_index - b.order_index)
      );
      return updated;
    },
    [processId]
  );

  const remove = useCallback(
    async (laneId: string) => {
      await deleteFlowLane(processId, laneId);
      setLanes((prev) => prev.filter((l) => l.id !== laneId));
    },
    [processId]
  );

  return { lanes, loading, error, refresh, create, update, remove };
}
