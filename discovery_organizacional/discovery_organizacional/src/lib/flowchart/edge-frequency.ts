import type { EdgeTransferFrequency, FlowEdgeData } from "@/types/flowchart";
import type { FlowNodeData } from "@/types/flowchart";

export function formatTransferFrequency(
  freq: EdgeTransferFrequency | undefined
): string {
  if (!freq) return "";
  const periodLabel =
    freq.period === "hour"
      ? "h"
      : freq.period === "day"
        ? "dia"
        : "sem";
  return `${freq.count}/${periodLabel}`;
}

/** Duração da animação SVG — mais volume = animação mais rápida. */
export function motionDurationSeconds(
  freq: EdgeTransferFrequency | undefined
): number {
  if (!freq || freq.count <= 0) return 3;
  const perHour =
    freq.period === "hour"
      ? freq.count
      : freq.period === "day"
        ? freq.count / 24
        : freq.count / (24 * 7);
  const clamped = Math.min(60, Math.max(0.5, perHour));
  return Math.round((4 / clamped) * 10) / 10;
}

export function shouldAnimateTransfer(options: {
  globalEnabled: boolean;
  edgeData: Partial<FlowEdgeData>;
  sourceNodeData?: FlowNodeData;
  /** When true, forces animation OFF (visualização simples). */
  simpleView?: boolean;
}): boolean {
  const { globalEnabled, edgeData, sourceNodeData, simpleView } = options;
  if (!edgeData.transfer_frequency) return false;
  if (edgeData.show_transfer_animation === false) return false;
  if (sourceNodeData?.show_transfer_animations === false) return false;
  if (simpleView === true) return false;
  return globalEnabled;
}
