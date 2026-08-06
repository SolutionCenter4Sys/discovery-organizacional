"use client";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import type { Process, ProcessScore } from "@/types";

interface ChartsProps {
  processes: (Process & { scores: ProcessScore | null })[];
}

const STATUS_COLORS = [
  "rgb(var(--c-success))",
  "rgb(var(--c-primary))",
  "rgb(var(--c-text-dim))",
];

const CHART_TOOLTIP_STYLE = {
  backgroundColor: "rgb(var(--c-surface))",
  border: "1px solid rgba(255,255,255,0.08)",
  borderRadius: "8px",
  color: "rgb(var(--c-text))",
  fontSize: "12px",
};

export function DashboardCharts({ processes }: ChartsProps) {
  const scored = processes.filter((p) => p.scores);

  const roiData = scored
    .filter((p) => p.scores!.roi_annual)
    .sort((a, b) => Number(b.scores!.roi_annual) - Number(a.scores!.roi_annual))
    .slice(0, 10)
    .map((p) => ({
      name: (p.process_name || "Sem nome").substring(0, 20),
      roi: Number(p.scores!.roi_annual),
    }));

  const statusData = [
    {
      name: "Concluídos",
      value: processes.filter((p) => p.status === "completed").length,
    },
    {
      name: "Em andamento",
      value: processes.filter((p) => p.status === "in_progress").length,
    },
    {
      name: "Pendentes",
      value: processes.filter((p) => p.status === "pending").length,
    },
  ].filter((d) => d.value > 0);

  if (scored.length === 0 && processes.length === 0) {
    return null;
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {roiData.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">ROI por Processo</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={roiData} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  horizontal={false}
                  stroke="rgba(255,255,255,0.06)"
                />
                <XAxis
                  type="number"
                  tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`}
                  stroke="rgb(var(--c-text-dim))"
                  fontSize={11}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={100}
                  tick={{ fontSize: 12, fill: "rgb(var(--c-text-muted))" }}
                  stroke="rgb(var(--c-text-dim))"
                />
                <Tooltip
                  cursor={{ fill: "rgba(255,255,255,0.04)" }}
                  contentStyle={CHART_TOOLTIP_STYLE}
                  formatter={(value) =>
                    new Intl.NumberFormat("pt-BR", {
                      style: "currency",
                      currency: "BRL",
                    }).format(Number(value))
                  }
                />
                <Bar
                  dataKey="roi"
                  fill="rgb(var(--c-accent))"
                  radius={[0, 4, 4, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {statusData.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Status das Pesquisas</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={statusData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={4}
                  dataKey="value"
                  label={({ name, value }) => `${name}: ${value}`}
                >
                  {statusData.map((_, index) => (
                    <Cell
                      key={index}
                      fill={STATUS_COLORS[index % STATUS_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Legend
                  wrapperStyle={{
                    color: "rgb(var(--c-text-muted))",
                    fontSize: "12px",
                  }}
                />
                <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
