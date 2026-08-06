"use client";

import { useEffect, useState } from "react";
import type { AnalyticsSnapshot } from "@/lib/analytics/analytics-service";

async function fetchSnapshot(): Promise<AnalyticsSnapshot> {
  const res = await fetch("/api/analytics/snapshot", {
    credentials: "include",
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export function CatalogAnalyticsPanel() {
  const [data, setData] = useState<AnalyticsSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchSnapshot()
      .then(setData)
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  if (error) {
    return (
      <p className="text-sm text-foursys-danger">
        Analytics catálogo: {error}
      </p>
    );
  }
  if (!data) {
    return (
      <p className="text-sm text-foursys-text-muted">Carregando cobertura…</p>
    );
  }

  const { coverage, classify_funnel } = data.catalog;

  return (
    <div className="space-y-4 rounded-lg border border-white/5 p-4">
      <div>
        <h2 className="text-sm font-semibold tracking-wide text-foursys-text">
          Cobertura do catálogo
        </h2>
        <p className="text-xs text-foursys-text-muted mt-0.5">
          Independente do módulo Tokens
          {data.tokens === null ? " (Tokens OFF)" : ""}.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Serviços ativos" value={coverage.active_services} />
        <Stat
          label="Com processo"
          value={`${coverage.coverage_process_pct}%`}
          sub={`${coverage.linked_to_process} vínculos`}
        />
        <Stat
          label="Com sistema"
          value={`${coverage.coverage_system_pct}%`}
          sub={`${coverage.linked_to_system} vínculos`}
        />
        <Stat label="Total" value={coverage.total_services} />
      </div>

      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-foursys-text-dim mb-2">
          Funil classify
        </h3>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 text-sm">
          <FunnelChip label="matched" n={classify_funnel.matched} />
          <FunnelChip
            label="clarify"
            n={classify_funnel.needs_clarification}
          />
          <FunnelChip label="no_match" n={classify_funnel.no_match} />
          <FunnelChip label="out_of_scope" n={classify_funnel.out_of_scope} />
        </div>
        <p className="text-xs text-foursys-text-muted mt-2">
          Total eventos: {classify_funnel.total}
        </p>
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  sub,
}: {
  label: string;
  value: string | number;
  sub?: string;
}) {
  return (
    <div className="rounded-md bg-white/[0.03] px-3 py-2">
      <p className="text-[10px] uppercase tracking-wider text-foursys-text-dim">
        {label}
      </p>
      <p className="text-lg font-semibold text-foursys-text">{value}</p>
      {sub ? (
        <p className="text-[11px] text-foursys-text-muted">{sub}</p>
      ) : null}
    </div>
  );
}

function FunnelChip({ label, n }: { label: string; n: number }) {
  return (
    <div className="rounded border border-white/5 px-2 py-1.5">
      <span className="text-foursys-text-muted">{label}</span>
      <span className="float-right font-medium">{n}</span>
    </div>
  );
}
