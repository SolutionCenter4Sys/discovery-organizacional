"use client";

import { useState } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Loader2, RotateCcw, Save } from "lucide-react";
import {
  getResponses,
  updateProcess,
  upsertScore,
} from "@/lib/supabase-queries";
import {
  calculateCategoryScore,
  calculateAutomationPotential,
  determineAutomationCoverage,
  calculateFTE,
  calculateROI,
  normalizeProcessScore,
} from "@/lib/scoring-engine";
import type { Process, ProcessScore, ScoreCategory } from "@/types";
import type { ROIInputs } from "@/lib/scoring-engine";

const DEFAULTS: ROIInputs = {
  hourlyRateArea: 45,
  hourlyRateDev: 120,
  hoursToBuiltRobot: 160,
  workingHoursPerMonth: 176,
};

function readLocalStorageConfig(): Partial<ROIInputs> {
  try {
    const stored = localStorage.getItem("roi_config");
    if (stored) return JSON.parse(stored) as Partial<ROIInputs>;
  } catch {
    // ignore
  }
  return {};
}

function resolveConfig(process: Process): ROIInputs {
  const local = readLocalStorageConfig();
  const localArea = Number(local.hourlyRateArea) || DEFAULTS.hourlyRateArea;
  const localDev = Number(local.hourlyRateDev) || DEFAULTS.hourlyRateDev;
  const localHours = Number(local.hoursToBuiltRobot) || DEFAULTS.hoursToBuiltRobot;
  const localMonth = Number(local.workingHoursPerMonth) || DEFAULTS.workingHoursPerMonth;
  return {
    hourlyRateArea: process.roi_hourly_rate_area ?? localArea,
    hourlyRateDev: process.roi_hourly_rate_dev ?? localDev,
    hoursToBuiltRobot: process.roi_hours_to_build ?? localHours,
    workingHoursPerMonth: process.roi_working_hours_month ?? localMonth,
  };
}

interface ProcessROIConfigProps {
  process: Process;
  scores: ProcessScore | null;
  onRecalculated: (scores: ProcessScore) => void;
}

const SCORE_CATEGORIES: ScoreCategory[] = [
  "stability",
  "data_complexity",
  "info_quality",
  "bottleneck",
  "technology",
  "frequency",
];

export function ProcessROIConfig({
  process,
  scores,
  onRecalculated,
}: ProcessROIConfigProps) {
  const initial = resolveConfig(process);

  const [config, setConfig] = useState({
    hourlyRateArea: String(initial.hourlyRateArea),
    hourlyRateDev: String(initial.hourlyRateDev),
    hoursToBuiltRobot: String(initial.hoursToBuiltRobot),
    workingHoursPerMonth: String(initial.workingHoursPerMonth),
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function field(key: keyof typeof config, label: string, hint: string) {
    return (
      <div className="space-y-1.5">
        <Label className="text-xs">{label}</Label>
        <Input
          type="number"
          min={0}
          step="any"
          value={config[key]}
          onChange={(e) =>
            setConfig((c) => ({
              ...c,
              [key]: (e.target as HTMLInputElement).value,
            }))
          }
          className="h-8 text-sm"
        />
        <p className="text-[11px] text-muted-foreground">{hint}</p>
      </div>
    );
  }

  async function handleSaveAndRecalculate() {
    setSaving(true);
    setError(null);
    try {
      const roiInputs: ROIInputs = {
        hourlyRateArea: Number(config.hourlyRateArea) || DEFAULTS.hourlyRateArea,
        hourlyRateDev: Number(config.hourlyRateDev) || DEFAULTS.hourlyRateDev,
        hoursToBuiltRobot:
          Number(config.hoursToBuiltRobot) || DEFAULTS.hoursToBuiltRobot,
        workingHoursPerMonth:
          Number(config.workingHoursPerMonth) || DEFAULTS.workingHoursPerMonth,
      };

      // Persist config on process record
      await updateProcess(process.id, {
        roi_hourly_rate_area: roiInputs.hourlyRateArea,
        roi_hourly_rate_dev: roiInputs.hourlyRateDev,
        roi_hours_to_build: roiInputs.hoursToBuiltRobot,
        roi_working_hours_month: roiInputs.workingHoursPerMonth,
      });

      // Fetch existing responses to re-derive FTE inputs
      const responses = await getResponses(process.id);
      const answerMap: Record<number, string> = {};
      for (const r of responses) {
        answerMap[r.question_number] = r.answer;
      }

      const questionScores: Record<number, number> = {};
      for (const r of responses) {
        if (r.score != null) questionScores[r.question_number] = r.score;
      }

      // Re-calculate category scores
      const categoryScores = {} as Record<ScoreCategory, number>;
      for (const cat of SCORE_CATEGORIES) {
        categoryScores[cat] = calculateCategoryScore(cat, questionScores);
      }

      const automationPotential = calculateAutomationPotential(categoryScores);
      const automationCoverage = determineAutomationCoverage(categoryScores);

      const fte = calculateFTE({
        numCollaborators: Number(answerMap[18]) || 1,
        periodicity: answerMap[30] || "Semanal",
        frequencyCount: Number(answerMap[31]) || 1,
        executionTimeMinutes: Number(answerMap[33]) || 0,
      });

      const roiResult = calculateROI(fte.fteAnnual, roiInputs);

      const updated = await upsertScore({
        process_id: process.id,
        stability_score: categoryScores.stability,
        data_complexity_score: categoryScores.data_complexity,
        info_quality_score: categoryScores.info_quality,
        bottleneck_score: categoryScores.bottleneck,
        technology_score: categoryScores.technology,
        frequency_score: categoryScores.frequency,
        automation_potential: automationPotential,
        automation_coverage: automationCoverage,
        fte_weekly: fte.fteWeekly,
        fte_annual: fte.fteAnnual,
        roi_annual: roiResult.roiAnnual,
      });

      onRecalculated(normalizeProcessScore(updated));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao recalcular.");
    } finally {
      setSaving(false);
    }
  }

  const roiInputs: ROIInputs = {
    hourlyRateArea: Number(config.hourlyRateArea) || DEFAULTS.hourlyRateArea,
    hourlyRateDev: Number(config.hourlyRateDev) || DEFAULTS.hourlyRateDev,
    hoursToBuiltRobot:
      Number(config.hoursToBuiltRobot) || DEFAULTS.hoursToBuiltRobot,
    workingHoursPerMonth:
      Number(config.workingHoursPerMonth) || DEFAULTS.workingHoursPerMonth,
  };

  const fteAnnual = scores ? Number(scores.fte_annual) : null;
  const preview = fteAnnual != null ? calculateROI(fteAnnual, roiInputs) : null;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <RotateCcw className="h-4 w-4 text-muted-foreground" />
          Configuração de ROI
        </CardTitle>
        <CardDescription className="text-xs">
          Parâmetros exclusivos deste processo. Sobrescrevem a configuração
          global.{" "}
          {process.roi_hourly_rate_area == null && (
            <span className="text-muted-foreground/70">
              (usando valores globais ou padrão)
            </span>
          )}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          {field(
            "hourlyRateArea",
            "Valor/hora da área (R$)",
            "Custo médio por hora dos profissionais da área"
          )}
          {field(
            "hourlyRateDev",
            "Valor/hora desenvolvimento (R$)",
            "Custo por hora para desenvolver a automação"
          )}
          {field(
            "hoursToBuiltRobot",
            "Horas para construir o robô",
            "Estimativa de horas de desenvolvimento"
          )}
          {field(
            "workingHoursPerMonth",
            "Horas úteis/mês",
            "Horas trabalhadas por mês por colaborador"
          )}
        </div>

        {preview && (
          <div className="rounded-md border border-white/10 bg-muted/30 p-3 text-xs space-y-1 text-muted-foreground">
            <p className="font-medium text-foreground text-sm">
              Prévia do cálculo
            </p>
            <p>
              Economia anual:{" "}
              <span className="font-medium text-foreground">
                {new Intl.NumberFormat("pt-BR", {
                  style: "currency",
                  currency: "BRL",
                }).format(preview.savingAnnual)}
              </span>
            </p>
            <p>
              Custo de desenvolvimento:{" "}
              <span className="font-medium text-foreground">
                {new Intl.NumberFormat("pt-BR", {
                  style: "currency",
                  currency: "BRL",
                }).format(preview.devCost)}
              </span>
            </p>
            <p>
              ROI anual:{" "}
              <span
                className={`font-semibold ${preview.roiAnnual >= 0 ? "text-green-500" : "text-red-400"}`}
              >
                {new Intl.NumberFormat("pt-BR", {
                  style: "currency",
                  currency: "BRL",
                }).format(preview.roiAnnual)}
              </span>
            </p>
            {preview.paybackMonths != null && (
              <p>
                Payback:{" "}
                <span className="font-medium text-foreground">
                  {preview.paybackMonths} mes
                  {preview.paybackMonths === 1 ? "" : "es"}
                </span>
              </p>
            )}
          </div>
        )}

        {error && (
          <p className="text-xs text-red-400">{error}</p>
        )}

        <Button
          onClick={handleSaveAndRecalculate}
          disabled={saving || !scores}
          size="sm"
          className="w-full sm:w-auto"
        >
          {saving ? (
            <>
              <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
              Recalculando…
            </>
          ) : (
            <>
              <Save className="h-3.5 w-3.5 mr-1.5" />
              Salvar e Recalcular ROI
            </>
          )}
        </Button>

        {!scores && (
          <p className="text-xs text-muted-foreground">
            Complete ao menos o Quick Scan para habilitar o recálculo.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
