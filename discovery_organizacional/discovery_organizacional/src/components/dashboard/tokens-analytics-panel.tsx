"use client";

import { useEffect, useMemo, useState } from "react";
import type { AnalyticsSnapshot } from "@/lib/analytics/analytics-service";
import { generateAnalyticsReport } from "@/lib/export-xlsx/analytics-export";
import { Button } from "@/components/ui/button";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Line,
  LineChart,
} from "recharts";

async function fetchSnapshot(): Promise<AnalyticsSnapshot> {
  const res = await fetch("/api/analytics/snapshot", { credentials: "include" });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

type ShowbackMode = "area" | "responsible";

export function TokensAnalyticsPanel() {
  const [data, setData] = useState<AnalyticsSnapshot | null>(null);
  const [mode, setMode] = useState<ShowbackMode>("area");
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    fetchSnapshot().then(setData).catch(console.error);
  }, []);

  const tokens = data?.tokens ?? null;

  const funnelData = useMemo(() => {
    if (!tokens) return [];
    const f = tokens.demand_funnel;
    return [
      { name: "Criada", value: f.criada },
      { name: "Priorizada", value: f.priorizada },
      { name: "Executada", value: f.executada },
      { name: "Concluída", value: f.concluida },
      { name: "Cancelada", value: f.cancelada },
    ];
  }, [tokens]);

  const showbackRows = useMemo(() => {
    if (!tokens) return [];
    if (mode === "area") {
      return tokens.by_area.map((b) => ({
        key: `${b.area_id}-${b.competencia}`,
        label: `${b.area_name ?? b.area_id} (${b.competencia})`,
        capacity: b.capacity_tokens,
        reserved: b.reserved_tokens,
        consumed: b.consumed_tokens,
        available: b.available_tokens,
        overdraft: b.overdraft,
      }));
    }
    return tokens.by_responsible.map((r) => ({
      key: r.user_id,
      label: r.label,
      capacity: null as number | null,
      reserved: r.reserved,
      consumed: r.consumed,
      available: null as number | null,
      overdraft: false,
    }));
  }, [tokens, mode]);

  if (!data) {
    return (
      <p className="text-sm text-foursys-text-muted">Carregando analytics…</p>
    );
  }

  if (!tokens) return null;

  async function onExport() {
    if (!data) return;
    setExporting(true);
    try {
      await generateAnalyticsReport(data);
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-4 rounded-lg border border-white/5 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-foursys-text">
            Tokens — capacidade e consumo
          </h2>
          <p className="text-xs text-foursys-text-muted">
            Namespace separado do painel de catálogo · showback com toggle
          </p>
        </div>
        <div className="flex gap-2">
          <div className="flex rounded-md border border-white/10 overflow-hidden text-xs">
            <button
              type="button"
              className={`px-3 py-1.5 ${
                mode === "area" ? "bg-foursys-primary/30" : "bg-transparent"
              }`}
              onClick={() => setMode("area")}
            >
              Por área
            </button>
            <button
              type="button"
              className={`px-3 py-1.5 ${
                mode === "responsible"
                  ? "bg-foursys-primary/30"
                  : "bg-transparent"
              }`}
              onClick={() => setMode("responsible")}
            >
              Por responsável
            </button>
          </div>
          <Button size="sm" variant="ghost" onClick={onExport} disabled={exporting}>
            Exportar XLSX
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-white/5 text-left text-foursys-text-muted">
              <th className="p-2">{mode === "area" ? "Área" : "Responsável"}</th>
              {mode === "area" ? <th className="p-2">Capacidade</th> : null}
              <th className="p-2">Reservado</th>
              <th className="p-2">Consumido</th>
              {mode === "area" ? <th className="p-2">Disponível</th> : null}
            </tr>
          </thead>
          <tbody>
            {showbackRows.map((r) => (
              <tr key={r.key} className="border-b border-white/5">
                <td className="p-2">{r.label}</td>
                {mode === "area" ? <td className="p-2">{r.capacity}</td> : null}
                <td className="p-2">{r.reserved}</td>
                <td className="p-2">{r.consumed}</td>
                {mode === "area" ? (
                  <td
                    className={`p-2 ${r.overdraft ? "text-amber-300" : ""}`}
                  >
                    {r.available}
                    {r.overdraft ? " ⚠" : ""}
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="h-56">
          <p className="text-xs uppercase tracking-wider text-foursys-text-dim mb-2">
            Funil de demandas
          </p>
          <ResponsiveContainer width="100%" height="90%">
            <BarChart data={funnelData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="value" fill="rgb(var(--c-accent))" name="Demandas" />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="h-56">
          <p className="text-xs uppercase tracking-wider text-foursys-text-dim mb-2">
            Trends multi-mês
          </p>
          <ResponsiveContainer width="100%" height="90%">
            <LineChart data={tokens.trends}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
              <XAxis dataKey="competencia" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="reserved" name="Reservado" stroke="#60a5fa" />
              <Line type="monotone" dataKey="consumed" name="Consumido" stroke="#34d399" />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div>
        <p className="text-xs uppercase tracking-wider text-foursys-text-dim mb-2">
          Heatmap área × sistema (demandas com serviço)
        </p>
        {tokens.heatmap_area_system.length === 0 ? (
          <p className="text-sm text-foursys-text-muted">
            Sem vínculos serviço↔sistema nas demandas ainda.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-white/5 text-left">
                  <th className="p-2">Área</th>
                  <th className="p-2">Sistema</th>
                  <th className="p-2">Demandas</th>
                  <th className="p-2">Consumido</th>
                </tr>
              </thead>
              <tbody>
                {tokens.heatmap_area_system.map((c) => (
                  <tr
                    key={`${c.area_id}-${c.system_id}`}
                    className="border-b border-white/5"
                  >
                    <td className="p-2">{c.area_name}</td>
                    <td className="p-2">{c.system_name}</td>
                    <td className="p-2">{c.demand_count}</td>
                    <td className="p-2">{c.consumed_tokens}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
