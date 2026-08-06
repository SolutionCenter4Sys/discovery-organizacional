"use client";

import type { FlowNodeData } from "@/types";
import { formatDurationMinutes } from "@/lib/flowchart/format-duration";

interface Props {
  data: FlowNodeData;
  responsibleLabels?: string[];
  systemLabels?: string[];
  /** When true, hide duration and SLA chrome (visualização simples). */
  simpleView?: boolean;
}

export interface OperationalBadgeVisibility {
  duration: boolean;
  sla: boolean;
  responsible: boolean;
  systems: boolean;
}

/** Which badge rows are shown for the current view mode. */
export function getOperationalBadgeVisibility(options: {
  simpleView?: boolean;
}): OperationalBadgeVisibility {
  const hideDurationAndSla = options.simpleView === true;
  return {
    duration: !hideDurationAndSla,
    sla: !hideDurationAndSla,
    responsible: true,
    systems: true,
  };
}

/** Resolve nomes de exibição — labels > nomes salvos > UUIDs. */
export function resolveOperationalSystems(
  data: FlowNodeData,
  systemLabels: string[] = []
): string[] {
  if (systemLabels.length > 0) return systemLabels;
  if (data.systems?.length) return data.systems;
  return data.system_ids ?? [];
}

/** Resolve nomes de responsáveis — labels > texto > UUIDs. */
export function resolveOperationalResponsibles(
  data: FlowNodeData,
  responsibleLabels: string[] = []
): string[] {
  if (responsibleLabels.length > 0) return responsibleLabels;
  if (data.responsavel) return [data.responsavel];
  return data.responsible_ids ?? [];
}

/** Badges compactos de metadados operacionais no card do nó. */
export function NodeOperationalBadges({
  data,
  responsibleLabels = [],
  systemLabels = [],
  simpleView = false,
}: Props) {
  const visibility = getOperationalBadgeVisibility({ simpleView });
  const hasDuration =
    visibility.duration &&
    typeof data.duration_minutes === "number" &&
    data.duration_minutes >= 0;
  const hasSla =
    visibility.sla &&
    typeof data.sla_minutes === "number" &&
    data.sla_minutes >= 0;
  const responsibles = visibility.responsible
    ? resolveOperationalResponsibles(data, responsibleLabels)
    : [];
  const systems = visibility.systems
    ? resolveOperationalSystems(data, systemLabels)
    : [];

  if (!hasDuration && !hasSla && responsibles.length === 0 && systems.length === 0) {
    return null;
  }

  return (
    <div className="mt-1.5 flex flex-col gap-0.5 text-[10px] leading-tight opacity-90">
      {hasDuration && (
        <span className="text-foursys-accent">
          ⏱ {formatDurationMinutes(data.duration_minutes)}
        </span>
      )}
      {hasSla && (
        <span className="text-amber-300/90">
          SLA {formatDurationMinutes(data.sla_minutes)}
        </span>
      )}
      {responsibles.length > 0 && (
        <span className="truncate" title={responsibles.join(", ")}>
          👤 {responsibles.join(", ")}
        </span>
      )}
      {systems.length > 0 && (
        <span className="truncate" title={systems.join(", ")}>
          💻 {systems.slice(0, 2).join(", ")}
          {systems.length > 2 ? ` +${systems.length - 2}` : ""}
        </span>
      )}
    </div>
  );
}
