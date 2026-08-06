"use client";

import { useEffect, useState, useMemo } from "react";
import { getProcesses } from "@/lib/supabase-queries";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Loader2,
  Calculator,
  TrendingUp,
  Users,
  DollarSign,
  Clock,
} from "lucide-react";
import type { Process, ProcessScore } from "@/types";

interface SimulationParams {
  hourlyRateArea: number;
  hourlyRateDev: number;
  avgHoursPerRobot: number;
  selectedProcessIds: Set<string>;
}

interface SimulationResult {
  totalFte: number;
  annualSaving: number;
  totalInvestment: number;
  netRoi: number;
  paybackMonths: number;
  peopleFreed: number;
  processCount: number;
}

export default function SimulatorPage() {
  const [processes, setProcesses] = useState<
    (Process & { scores: ProcessScore | null })[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [params, setParams] = useState<SimulationParams>({
    hourlyRateArea: 35,
    hourlyRateDev: 120,
    avgHoursPerRobot: 160,
    selectedProcessIds: new Set<string>(),
  });

  useEffect(() => {
    getProcesses().then((data) => {
      setProcesses(data);
      setParams((prev) => ({
        ...prev,
        selectedProcessIds: new Set(
          data
            .filter((p) => p.scores)
            .sort(
              (a, b) =>
                Number(b.scores?.automation_potential || 0) -
                Number(a.scores?.automation_potential || 0)
            )
            .slice(0, 5)
            .map((p) => p.id)
        ),
      }));
      setLoading(false);
    });
  }, []);

  const scored = useMemo(
    () => processes.filter((p) => p.scores),
    [processes]
  );

  const result = useMemo<SimulationResult>(() => {
    const selected = scored.filter((p) =>
      params.selectedProcessIds.has(p.id)
    );

    const totalFte = selected.reduce(
      (sum, p) => sum + (Number(p.scores?.fte_annual) || 0),
      0
    );

    const annualHours = totalFte * 160 * 12;
    const annualSaving = annualHours * params.hourlyRateArea;
    const totalInvestment =
      selected.length * params.avgHoursPerRobot * params.hourlyRateDev;
    const netRoi = annualSaving - totalInvestment;

    const monthlySaving = annualSaving / 12;
    const paybackMonths =
      monthlySaving > 0 ? Math.ceil(totalInvestment / monthlySaving) : 0;

    return {
      totalFte,
      annualSaving,
      totalInvestment,
      netRoi,
      paybackMonths,
      peopleFreed: Math.round(totalFte * 10) / 10,
      processCount: selected.length,
    };
  }, [scored, params]);

  function toggleProcess(id: string) {
    setParams((prev) => {
      const next = new Set(prev.selectedProcessIds);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return { ...prev, selectedProcessIds: next };
    });
  }

  function selectTopN(n: number) {
    const topIds = scored
      .sort(
        (a, b) =>
          Number(b.scores?.automation_potential || 0) -
          Number(a.scores?.automation_potential || 0)
      )
      .slice(0, n)
      .map((p) => p.id);
    setParams((prev) => ({
      ...prev,
      selectedProcessIds: new Set(topIds),
    }));
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const fmt = (v: number) =>
    new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
      maximumFractionDigits: 0,
    }).format(v);

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight gradient-text flex items-center gap-2">
          <Calculator className="h-6 w-6" />
          Simulador What-If
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Simule cenários de automação e veja projeções de saving, investimento e payback
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Parâmetros</CardTitle>
              <CardDescription>
                Ajuste os valores para simular diferentes cenários
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label className="text-xs">Custo/hora área (R$)</Label>
                  <Input
                    type="number"
                    value={params.hourlyRateArea}
                    onChange={(e) =>
                      setParams((prev) => ({
                        ...prev,
                        hourlyRateArea:
                          Number((e.target as HTMLInputElement).value) || 0,
                      }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs">Custo/hora dev (R$)</Label>
                  <Input
                    type="number"
                    value={params.hourlyRateDev}
                    onChange={(e) =>
                      setParams((prev) => ({
                        ...prev,
                        hourlyRateDev:
                          Number((e.target as HTMLInputElement).value) || 0,
                      }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs">Horas/robô (média)</Label>
                  <Input
                    type="number"
                    value={params.avgHoursPerRobot}
                    onChange={(e) =>
                      setParams((prev) => ({
                        ...prev,
                        avgHoursPerRobot:
                          Number((e.target as HTMLInputElement).value) || 0,
                      }))
                    }
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">
                  Selecione os Processos
                </CardTitle>
                <div className="flex gap-1">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => selectTopN(3)}
                  >
                    Top 3
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => selectTopN(5)}
                  >
                    Top 5
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => selectTopN(10)}
                  >
                    Top 10
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setParams((prev) => ({
                        ...prev,
                        selectedProcessIds: new Set(scored.map((p) => p.id)),
                      }))
                    }
                  >
                    Todos
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-1 max-h-[400px] overflow-y-auto">
                {scored.map((p) => {
                  const selected = params.selectedProcessIds.has(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => toggleProcess(p.id)}
                      className={`w-full flex items-center justify-between rounded-md px-3 py-2 text-left text-sm transition-colors ${
                        selected
                          ? "bg-primary/10 border border-primary/20"
                          : "hover:bg-muted/50 border border-transparent"
                      }`}
                    >
                      <div className="flex-1 min-w-0">
                        <span className="font-medium truncate block">
                          {p.process_name || "Sem nome"}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {p.area_name || "—"}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground shrink-0 ml-2">
                        <span>
                          PA:{" "}
                          {Number(p.scores?.automation_potential).toFixed(1)}
                        </span>
                        <span>
                          FTE: {Number(p.scores?.fte_annual).toFixed(2)}
                        </span>
                      </div>
                    </button>
                  );
                })}

                {scored.length === 0 && (
                  <p className="text-sm text-muted-foreground py-4 text-center">
                    Nenhum processo com score calculado.
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Projeção</CardTitle>
              <CardDescription>
                {result.processCount} processo
                {result.processCount !== 1 ? "s" : ""} selecionado
                {result.processCount !== 1 ? "s" : ""}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg bg-foursys-success/10 border border-foursys-success/20 p-3">
                  <div className="flex items-center gap-1 text-xs text-foursys-success mb-1">
                    <DollarSign className="h-3 w-3" />
                    Saving Anual
                  </div>
                  <div className="text-lg font-bold text-foursys-success tabular-nums">
                    {fmt(result.annualSaving)}
                  </div>
                </div>

                <div className="rounded-lg bg-foursys-danger/10 border border-foursys-danger/20 p-3">
                  <div className="flex items-center gap-1 text-xs text-foursys-danger mb-1">
                    <DollarSign className="h-3 w-3" />
                    Investimento
                  </div>
                  <div className="text-lg font-bold text-foursys-danger tabular-nums">
                    {fmt(result.totalInvestment)}
                  </div>
                </div>

                <div className="rounded-lg bg-foursys-primary/10 border border-foursys-primary/20 p-3">
                  <div className="flex items-center gap-1 text-xs text-foursys-info mb-1">
                    <TrendingUp className="h-3 w-3" />
                    ROI Líquido (1o ano)
                  </div>
                  <div
                    className={`text-lg font-bold tabular-nums ${
                      result.netRoi >= 0
                        ? "text-foursys-success"
                        : "text-foursys-danger"
                    }`}
                  >
                    {fmt(result.netRoi)}
                  </div>
                </div>

                <div className="rounded-lg bg-foursys-warning/10 border border-foursys-warning/20 p-3">
                  <div className="flex items-center gap-1 text-xs text-foursys-warning mb-1">
                    <Clock className="h-3 w-3" />
                    Payback
                  </div>
                  <div className="text-lg font-bold text-foursys-warning tabular-nums">
                    {result.paybackMonths > 0
                      ? `${result.paybackMonths} meses`
                      : "—"}
                  </div>
                </div>
              </div>

              <div className="border-t pt-3 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground flex items-center gap-1">
                    <Users className="h-3.5 w-3.5" />
                    FTE recuperável
                  </span>
                  <span className="font-medium">
                    {result.totalFte.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">
                    Pessoas equivalentes
                  </span>
                  <span className="font-medium">{result.peopleFreed}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">
                    Saving mensal
                  </span>
                  <span className="font-medium">
                    {fmt(result.annualSaving / 12)}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Projeção 3 anos</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 text-sm">
                {[1, 2, 3].map((year) => {
                  const cumSaving = result.annualSaving * year;
                  const cumNet = cumSaving - result.totalInvestment;
                  return (
                    <div
                      key={year}
                      className="flex items-center justify-between rounded-md bg-muted/50 px-3 py-2"
                    >
                      <span className="text-muted-foreground">
                        Ano {year}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground">
                          Saving: {fmt(cumSaving)}
                        </span>
                        <Badge
                          variant={cumNet >= 0 ? "default" : "secondary"}
                          className="text-xs"
                        >
                          {cumNet >= 0 ? "+" : ""}
                          {fmt(cumNet)}
                        </Badge>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
