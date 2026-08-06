import type { CatalogResponsibleRow } from "@/lib/supabase-queries";
import type { CatalogSystem } from "@/types/catalog";
import { parseDurationInput } from "@/lib/flowchart/format-duration";

export interface OperationalNodePatch {
  duration_minutes?: number;
  sla_minutes?: number;
  responsible_ids?: string[];
  system_ids?: string[];
  responsavel?: string;
  systems?: string[];
  show_transfer_animations?: boolean;
}

export interface OperationalFormSnapshot {
  duration: string;
  sla: string;
  showAnimations: boolean;
  selectedResponsibleIds: string[];
  selectedSystemIds: string[];
}

/** Pure helper — build patch from form + catalog (testável sem React). */
export function buildOperationalPatch(
  form: OperationalFormSnapshot,
  responsibles: CatalogResponsibleRow[],
  systems: CatalogSystem[]
): OperationalNodePatch {
  const respNames = form.selectedResponsibleIds
    .map((id) => responsibles.find((r) => r.id === id)?.name)
    .filter((n): n is string => !!n);
  const sysNames = form.selectedSystemIds
    .map((id) => systems.find((s) => s.id === id)?.name)
    .filter((n): n is string => !!n);
  return {
    duration_minutes: parseDurationInput(form.duration),
    sla_minutes: parseDurationInput(form.sla),
    responsible_ids: form.selectedResponsibleIds,
    system_ids: form.selectedSystemIds,
    responsavel: respNames.length > 0 ? respNames.join(", ") : undefined,
    systems: sysNames.length > 0 ? sysNames : undefined,
    show_transfer_animations: form.showAnimations,
  };
}
