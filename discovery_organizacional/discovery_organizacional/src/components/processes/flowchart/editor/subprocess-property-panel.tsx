"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { AutomationGroupMeta, FlowNodeData, Process, ProcessScore } from "@/types";
import { getProcesses } from "@/lib/supabase-queries";
import { formatDurationMinutes } from "@/lib/flowchart/format-duration";
import {
  SUBPROCESS_ACCENT_PRESETS,
  normalizeAccentColor,
} from "@/lib/flowchart/subprocess-visual-style";
import type { AutomationGroupAggregate } from "@/lib/flowchart/operational-aggregates";

export interface SubprocessAutomationPatch {
  automation_group: AutomationGroupMeta;
}

interface SubprocessPropertyPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  processId: string;
  nodeId: string | null;
  nodeLabel: string;
  data: FlowNodeData | null;
  metrics: AutomationGroupAggregate | null;
  onSave: (nodeId: string, patch: SubprocessAutomationPatch) => void;
  onAccentColorChange: (nodeId: string, accentColor: string | undefined) => void;
}

function groupFromData(data: FlowNodeData | null): AutomationGroupMeta {
  return {
    suggested_pa: data?.automation_group?.suggested_pa ?? null,
    scope: data?.automation_group?.scope ?? "partial",
    notes: data?.automation_group?.notes ?? "",
    linked_process_id: data?.automation_group?.linked_process_id ?? null,
  };
}

export function SubprocessPropertyPanel({
  open,
  onOpenChange,
  processId,
  nodeId,
  nodeLabel,
  data,
  metrics,
  onSave,
  onAccentColorChange,
}: SubprocessPropertyPanelProps) {
  const initial = groupFromData(data);
  const [linkedProcessId, setLinkedProcessId] = useState<string>(
    initial.linked_process_id ?? ""
  );
  const [notes, setNotes] = useState(initial.notes ?? "");
  const [processFilter, setProcessFilter] = useState("");
  const [processes, setProcesses] = useState<
    (Process & { scores: ProcessScore | null })[]
  >([]);

  useEffect(() => {
    if (!open) return;
    void getProcesses()
      .then(setProcesses)
      .catch(console.error);
  }, [open]);

  const acceptedPa = data?.automation_group?.suggested_pa;
  const heuristicPa = metrics?.suggested_pa ?? null;
  const paSource = metrics?.suggested_pa_source ?? "none";
  const canAcceptPa =
    heuristicPa !== null &&
    (typeof acceptedPa !== "number" ||
      Math.abs(acceptedPa - heuristicPa) > 0.05);

  const filteredProcesses = useMemo(() => {
    const q = processFilter.trim().toLowerCase();
    return processes
      .filter((p) => p.id !== processId)
      .filter((p) => {
        if (!q) return true;
        const area = p.area_name?.toLowerCase() ?? "";
        return (
          p.process_name.toLowerCase().includes(q) || area.includes(q)
        );
      })
      .slice(0, 25);
  }, [processFilter, processes, processId]);

  function handleSave() {
    if (!nodeId) return;
    onSave(nodeId, {
      automation_group: {
        suggested_pa: acceptedPa ?? null,
        scope: "partial",
        notes: notes.trim() || undefined,
        linked_process_id: linkedProcessId || null,
      },
    });
    onOpenChange(false);
  }

  function handleAcceptPa() {
    if (!nodeId || heuristicPa === null) return;
    onSave(nodeId, {
      automation_group: {
        ...groupFromData(data),
        suggested_pa: heuristicPa,
        scope: "partial",
        notes: notes.trim() || undefined,
        linked_process_id: linkedProcessId || null,
      },
    });
    onOpenChange(false);
  }

  function handleAccentColorChange(accentColor: string | undefined) {
    if (!nodeId) return;
    onAccentColorChange(nodeId, accentColor);
  }

  const linkedProcess = processes.find((p) => p.id === linkedProcessId);
  const activeAccent = normalizeAccentColor(data?.accent_color);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-md overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Grupo de automação</SheetTitle>
          <SheetDescription>{nodeLabel || "Subprocesso"}</SheetDescription>
        </SheetHeader>

        <div className="flex flex-col gap-4 px-4 pb-6">
          {metrics && metrics.child_action_count > 0 && (
            <div className="rounded-lg border border-white/10 bg-white/5 p-3 text-xs space-y-1">
              <p className="font-medium text-foursys-text">Métricas do bloco</p>
              <p className="text-foursys-text-muted">
                {metrics.child_action_count} ações · Σ{" "}
                {formatDurationMinutes(metrics.duration_sum_minutes)} ·{" "}
                {metrics.action_share_pct ?? 0}% do processo
              </p>
            </div>
          )}

          <div className="rounded-lg border border-white/10 bg-white/5 p-3 space-y-2">
            <Label>Cor do bloco</Label>
            <div className="flex items-center gap-1.5">
              {SUBPROCESS_ACCENT_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  title={`Cor ${preset.label}`}
                  aria-label={`Aplicar cor ${preset.label}`}
                  className="h-5 w-5 rounded-sm border border-white/20 hover:scale-110"
                  style={{
                    background: preset.hex,
                    boxShadow:
                      activeAccent === preset.hex
                        ? "0 0 0 2px rgb(var(--c-accent))"
                        : undefined,
                  }}
                  onClick={() => handleAccentColorChange(preset.hex)}
                />
              ))}
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="ml-1 h-7 px-2 text-xs"
                onClick={() => handleAccentColorChange(undefined)}
              >
                Cor padrão
              </Button>
            </div>
          </div>

          <div className="rounded-lg border border-foursys-accent/20 bg-foursys-accent/5 p-3 space-y-2">
            <Label>Potencial de automação (PA)</Label>
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="secondary">
                Sugerido: {heuristicPa?.toFixed(1) ?? "—"}
                {paSource === "manual" ? " (aceito)" : " (heurística)"}
              </Badge>
              {typeof acceptedPa === "number" && (
                <Badge variant="outline">Gravado: {acceptedPa.toFixed(1)}</Badge>
              )}
            </div>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={!canAcceptPa}
              onClick={handleAcceptPa}
            >
              Aceitar PA sugerido
            </Button>
          </div>

          <div>
            <Label>Processo vinculado</Label>
            <Input
              className="mt-1 mb-2"
              placeholder="Buscar processo…"
              value={processFilter}
              onChange={(e) => setProcessFilter(e.target.value)}
            />
            {linkedProcess && (
              <div className="mb-2 flex items-center gap-2">
                <Badge variant="secondary" className="gap-1">
                  {linkedProcess.process_name}
                  <button
                    type="button"
                    className="ml-1 opacity-70 hover:opacity-100"
                    onClick={() => setLinkedProcessId("")}
                    aria-label="Remover vínculo"
                  >
                    ×
                  </button>
                </Badge>
                <Link
                  href={`/processes/${linkedProcess.id}`}
                  className="text-xs text-foursys-accent hover:underline"
                  target="_blank"
                >
                  Abrir
                </Link>
              </div>
            )}
            <div className="max-h-36 overflow-y-auto rounded border border-white/10 p-1 space-y-0.5">
              {filteredProcesses.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`w-full text-left text-xs px-2 py-1.5 rounded hover:bg-white/5 ${
                    linkedProcessId === p.id
                      ? "bg-foursys-accent/20 text-foursys-accent"
                      : ""
                  }`}
                  onClick={() => setLinkedProcessId(p.id)}
                >
                  <span className="font-medium">{p.process_name}</span>
                  {p.area_name && (
                    <span className="text-foursys-text-muted ml-1">
                      · {p.area_name}
                    </span>
                  )}
                </button>
              ))}
              {filteredProcesses.length === 0 && (
                <p className="px-2 py-2 text-xs text-foursys-text-muted">
                  Nenhum processo encontrado.
                </p>
              )}
            </div>
          </div>

          <div>
            <Label htmlFor="automation-notes">Notas do bloco</Label>
            <Input
              id="automation-notes"
              className="mt-1"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Escopo, premissas…"
            />
          </div>

          <Button onClick={handleSave} className="w-full">
            Salvar grupo
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
