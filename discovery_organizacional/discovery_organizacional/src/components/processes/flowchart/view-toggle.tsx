"use client";

import { useState } from "react";
import { Loader2, LayoutGrid, Network, Workflow } from "lucide-react";
import { patchFlowchartLayoutMode } from "@/lib/supabase-queries";
import type { LayoutMode, ProcessFlowchart } from "@/types";

interface Props {
  processId: string;
  mode: LayoutMode;
  onUpdated: (next: ProcessFlowchart) => void;
}

const OPTIONS: { id: LayoutMode; label: string; icon: typeof LayoutGrid }[] = [
  { id: "flow", label: "Fluxo", icon: Workflow },
  { id: "swimlane", label: "Lanes", icon: LayoutGrid },
  { id: "mindmap", label: "Mapa mental", icon: Network },
];

/**
 * Toggle de modo de visualização do fluxograma (Features 02.05 e 02.06).
 * Persiste no banco para que recarregar a página mantenha a escolha.
 */
export function ViewToggle({ processId, mode, onUpdated }: Props) {
  const [busy, setBusy] = useState<LayoutMode | null>(null);

  async function change(next: LayoutMode) {
    if (next === mode) return;
    setBusy(next);
    try {
      const updated = await patchFlowchartLayoutMode(processId, next);
      onUpdated(updated);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div
      role="group"
      className="inline-flex items-center rounded-md border border-white/10 bg-foursys-surface overflow-hidden"
    >
      {OPTIONS.map((opt) => {
        const Icon = opt.icon;
        const active = opt.id === mode;
        return (
          <button
            key={opt.id}
            type="button"
            disabled={busy !== null}
            className={`inline-flex items-center gap-1 text-[11px] px-2 py-1 border-r border-white/10 last:border-r-0 transition-colors ${
              active
                ? "bg-foursys-accent text-foursys-text"
                : "text-foursys-text-muted hover:bg-foursys-surface-2"
            }`}
            onClick={() => change(opt.id)}
          >
            {busy === opt.id ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Icon className="h-3 w-3" />
            )}
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
