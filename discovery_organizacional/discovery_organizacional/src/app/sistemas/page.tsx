"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { getCatalogSystemsUsage } from "@/lib/supabase-queries";
import { resolveCatalogIcon } from "@/lib/catalog/lucide-icon-map";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ChevronDown, ChevronRight, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface SystemUsage {
  id: string;
  name: string;
  icon_key: string;
  description: string;
  process_count: number;
  processes: { id: string; name: string }[];
}

export default function SistemasPage() {
  const [systems, setSystems] = useState<SystemUsage[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getCatalogSystemsUsage();
      setSystems(data);
    } catch {
      setSystems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function toggleExpand(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-foursys-text">Sistemas</h1>
        <p className="text-sm text-foursys-text-muted mt-1">
          Visão cross-processo dos sistemas cadastrados no catálogo.
        </p>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-foursys-accent" />
        </div>
      ) : systems.length === 0 ? (
        <p className="text-sm text-foursys-text-muted py-8 text-center">
          Nenhum sistema cadastrado.
        </p>
      ) : (
        <div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {systems.map((system) => {
            const Icon = resolveCatalogIcon(system.icon_key);
            const isOpen = expanded.has(system.id);
            const linkedProcesses = system.processes ?? [];

            return (
              <Card key={system.id} className="border-white/5">
                <CardHeader className="pb-2">
                  <div className="flex items-start gap-3">
                    <div className="rounded-md bg-foursys-accent/10 p-2">
                      <Icon className="h-5 w-5 text-foursys-accent" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <CardTitle className="text-base truncate">
                        {system.name}
                      </CardTitle>
                      <CardDescription className="line-clamp-2">
                        {system.description || "Sem descrição"}
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <button
                    type="button"
                    onClick={() => toggleExpand(system.id)}
                    className="flex w-full items-center justify-between text-sm text-foursys-text-muted hover:text-foursys-text"
                    disabled={system.process_count === 0}
                  >
                    <span>
                      {system.process_count} processo
                      {system.process_count !== 1 ? "s" : ""}
                    </span>
                    {system.process_count > 0 &&
                      (isOpen ? (
                        <ChevronDown className="h-4 w-4" />
                      ) : (
                        <ChevronRight className="h-4 w-4" />
                      ))}
                  </button>
                  {isOpen && linkedProcesses.length > 0 && (
                    <ul
                      className={cn(
                        "mt-2 space-y-1 border-t border-white/5 pt-2 text-sm"
                      )}
                    >
                      {linkedProcesses.map((proc) => (
                        <li key={proc.id}>
                          <Link
                            href={`/processes/${proc.id}`}
                            className="text-foursys-accent hover:underline"
                          >
                            {proc.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
