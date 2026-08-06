"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Database, Loader2 } from "lucide-react";
import { EditableList } from "@/components/ui/editable-list";
import { getCatalogSystems, patchFlowchartFields } from "@/lib/supabase-queries";
import type { ProcessFlowchart } from "@/types";

interface Props {
  systems: string[];
}

/**
 * Lista chip-like de sistemas registrados no fluxograma — modo read-only.
 * Mantido para retro-compatibilidade com telas que não permitem edição.
 */
export function SystemsBadges({ systems }: Props) {
  if (!systems.length) {
    return (
      <p className="text-xs text-foursys-text-muted italic">
        Nenhum sistema registrado.
      </p>
    );
  }
  return (
    <div className="flex flex-wrap gap-1.5">
      {systems.map((s) => (
        <Badge key={s} variant="accent" className="text-xs">
          <Database className="h-3 w-3" />
          {s}
        </Badge>
      ))}
    </div>
  );
}

interface EditableProps {
  processId: string;
  systems: string[];
  onUpdated: (next: ProcessFlowchart) => void;
}

/**
 * Versão editável usada no ApprovedView (Feature 02.02).
 * Sugere sistemas do catálogo; novos nomes são sincronizados ao catálogo no PATCH.
 */
export function SystemsBadgesEditable({
  processId,
  systems,
  onUpdated,
}: EditableProps) {
  const [catalogNames, setCatalogNames] = useState<string[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);

  const loadCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    try {
      const rows = await getCatalogSystems();
      setCatalogNames(rows.map((s) => s.name));
    } catch {
      setCatalogNames([]);
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  const suggestions = useMemo(() => {
    const merged = new Set<string>();
    for (const name of catalogNames) merged.add(name);
    for (const name of systems) merged.add(name);
    return [...merged].sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [catalogNames, systems]);

  return (
    <div className="space-y-1">
      {loadingCatalog && (
        <p className="text-[10px] text-foursys-text-muted flex items-center gap-1">
          <Loader2 className="h-3 w-3 animate-spin" />
          Carregando catálogo…
        </p>
      )}
      <EditableList
        values={systems}
        suggestions={suggestions}
        showSuggestionsOnFocus
        showCreateOption
        onSave={async (next) => {
          const updated = await patchFlowchartFields(processId, {
            systems: next,
          });
          onUpdated(updated);
          const added = next.filter(
            (n) => !catalogNames.some((c) => c.toLowerCase() === n.toLowerCase())
          );
          if (added.length > 0) {
            setCatalogNames((prev) =>
              [...new Set([...prev, ...added])].sort((a, b) =>
                a.localeCompare(b, "pt-BR")
              )
            );
          }
        }}
        placeholder="Nenhum sistema registrado."
        addLabel="Buscar ou adicionar sistema"
        badgeVariant="default"
      />
    </div>
  );
}
