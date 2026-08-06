"use client";

import { calculateROI } from "@/lib/scoring-engine";
import type { ROIInputs } from "@/lib/scoring-engine";

interface StepROICardProps {
  config: ROIInputs;
  onChange: (config: ROIInputs) => void;
  fteAnnual: number | null;
}

export function StepROICard({ config, onChange, fteAnnual }: StepROICardProps) {
  function fieldClass(filled: boolean) {
    return `w-full rounded-xl border bg-[#1F2547] px-4 py-3 text-sm text-foursys-text placeholder:text-foursys-text-dim focus:outline-none focus:border-foursys-accent/50 transition-colors ${
      filled ? "border-white/20" : "border-white/10"
    }`;
  }

  function update(key: keyof ROIInputs, raw: string) {
    const val = Number(raw);
    if (!isNaN(val) && val >= 0) {
      onChange({ ...config, [key]: val });
    }
  }

  const preview =
    fteAnnual != null && fteAnnual > 0
      ? calculateROI(fteAnnual, config)
      : null;

  const fmt = (n: number) =>
    new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(n);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4">
        {/* Valor/hora área */}
        <div className="space-y-2">
          <label className="text-sm font-semibold text-foursys-text block">
            Valor/hora da área (R$)
          </label>
          <p className="text-xs text-foursys-text-muted">
            Custo médio por hora dos colaboradores desta área
          </p>
          <input
            type="number"
            min={0}
            step="any"
            value={config.hourlyRateArea || ""}
            onChange={(e) => update("hourlyRateArea", e.target.value)}
            placeholder="Ex: 45"
            className={fieldClass(config.hourlyRateArea > 0)}
          />
        </div>

        {/* Valor/hora dev */}
        <div className="space-y-2">
          <label className="text-sm font-semibold text-foursys-text block">
            Valor/hora desenvolvimento (R$)
          </label>
          <p className="text-xs text-foursys-text-muted">
            Custo por hora para desenvolver a automação
          </p>
          <input
            type="number"
            min={0}
            step="any"
            value={config.hourlyRateDev || ""}
            onChange={(e) => update("hourlyRateDev", e.target.value)}
            placeholder="Ex: 120"
            className={fieldClass(config.hourlyRateDev > 0)}
          />
        </div>

        {/* Horas para construir */}
        <div className="space-y-2">
          <label className="text-sm font-semibold text-foursys-text block">
            Horas para construir o robô
          </label>
          <p className="text-xs text-foursys-text-muted">
            Estimativa de horas de desenvolvimento
          </p>
          <input
            type="number"
            min={0}
            step="any"
            value={config.hoursToBuiltRobot || ""}
            onChange={(e) => update("hoursToBuiltRobot", e.target.value)}
            placeholder="Ex: 160"
            className={fieldClass(config.hoursToBuiltRobot > 0)}
          />
        </div>

        {/* Horas úteis/mês */}
        <div className="space-y-2">
          <label className="text-sm font-semibold text-foursys-text block">
            Horas úteis por mês
          </label>
          <p className="text-xs text-foursys-text-muted">
            Horas trabalhadas por mês por colaborador
          </p>
          <input
            type="number"
            min={0}
            step="any"
            value={config.workingHoursPerMonth || ""}
            onChange={(e) => update("workingHoursPerMonth", e.target.value)}
            placeholder="Ex: 176"
            className={fieldClass(config.workingHoursPerMonth > 0)}
          />
        </div>
      </div>

      {/* ROI live preview */}
      <div
        className={`rounded-xl border p-4 transition-all duration-300 ${
          preview
            ? preview.roiAnnual >= 0
              ? "border-foursys-success/30 bg-foursys-success/5"
              : "border-foursys-error/30 bg-foursys-error/5"
            : "border-white/5 bg-white/5"
        }`}
      >
        <p className="text-xs text-foursys-text-muted mb-3 font-medium">
          {preview ? "Prévia do ROI (com base na volumetria)" : "Preencha a volumetria para ver a prévia do ROI"}
        </p>
        {preview ? (
          <div className="grid grid-cols-3 gap-4 text-center">
            <div>
              <p className="text-base font-bold text-foursys-text tabular-nums">
                {fmt(preview.savingAnnual)}
              </p>
              <p className="text-[10px] text-foursys-text-dim mt-0.5">
                economia/ano
              </p>
            </div>
            <div>
              <p className="text-base font-bold text-foursys-text tabular-nums">
                {fmt(preview.devCost)}
              </p>
              <p className="text-[10px] text-foursys-text-dim mt-0.5">
                custo dev
              </p>
            </div>
            <div>
              <p
                className={`text-base font-bold tabular-nums ${
                  preview.roiAnnual >= 0
                    ? "text-foursys-success"
                    : "text-foursys-error"
                }`}
              >
                {fmt(preview.roiAnnual)}
              </p>
              <p className="text-[10px] text-foursys-text-dim mt-0.5">
                ROI anual
              </p>
            </div>
          </div>
        ) : (
          <p className="text-xs text-foursys-text-dim text-center py-1">—</p>
        )}
        {preview?.paybackMonths != null && (
          <p className="text-center text-[10px] text-foursys-text-dim mt-3">
            Payback estimado:{" "}
            <span className="font-medium text-foursys-text">
              {preview.paybackMonths} {preview.paybackMonths === 1 ? "mês" : "meses"}
            </span>
          </p>
        )}
      </div>

      <p className="text-xs text-foursys-text-dim">
        Estes valores serão salvos para este processo. Você pode ajustá-los
        depois na aba Resumo.
      </p>
    </div>
  );
}
