import type { ProcessWithScore } from "./types";
import { DEFAULT_ROI } from "./types";

export interface ScoreLike {
  automation_potential?: number | null;
  automation_coverage?: "low" | "medium" | "high";
  fte_annual?: number | null;
  roi_annual?: number | null;
  business_impact_score?: number | null;
}

const COVERAGE_MULT = { low: 0.6, medium: 0.8, high: 1.0 } as const;

/**
 * Composite priority score replicating `calculatePriorityScore` from scoring-engine.
 * Kept inline so the report doesn't depend on importing the whole engine.
 */
export function priorityScore(
  pa: number,
  fteAnnual: number,
  roiAnnual: number | null | undefined,
  biz: number,
  coverage: "low" | "medium" | "high"
): number {
  const paNorm = (pa || 0) / 5;
  const cov = COVERAGE_MULT[coverage] ?? 0.6;
  const fteImpact = Math.min(fteAnnual || 0, 10) / 10;
  const bizImpact = (biz || 0) / 5;
  const score =
    paNorm * 0.4 * cov +
    fteImpact * 0.15 +
    (roiAnnual && roiAnnual > 0 ? 0.15 : 0) +
    bizImpact * 0.3;
  return Math.round(score * 1000) / 1000;
}

export interface RankedProcess {
  process: ProcessWithScore;
  pa: number;
  fteAnnual: number;
  roiAnnual: number;
  businessImpact: number;
  coverage: "low" | "medium" | "high";
  priority: number;
  rank: number;
}

export function rankAll(processes: ProcessWithScore[]): RankedProcess[] {
  const ranked = processes.map<Omit<RankedProcess, "rank">>((p) => {
    const s = (p.scores ?? {}) as ScoreLike;
    const pa = Number(s.automation_potential ?? 0);
    const fteAnnual = Number(s.fte_annual ?? 0);
    const roiAnnual = Number(s.roi_annual ?? 0);
    const businessImpact = Number(s.business_impact_score ?? 0);
    const coverage = (s.automation_coverage ?? "low") as "low" | "medium" | "high";
    return {
      process: p,
      pa,
      fteAnnual,
      roiAnnual,
      businessImpact,
      coverage,
      priority: priorityScore(pa, fteAnnual, roiAnnual, businessImpact, coverage),
    };
  });

  ranked.sort((a, b) => b.priority - a.priority);
  return ranked.map((r, i) => ({ ...r, rank: i + 1 }));
}

export function recommendation(r: RankedProcess): string {
  if (r.pa >= 3.5 && r.roiAnnual > 0 && r.coverage !== "low") return "Quick win — automatizar prioritariamente";
  if (r.pa >= 3.0 && r.roiAnnual > 0) return "Investir — bom potencial e ROI positivo";
  if (r.pa >= 2.5) return "Avaliar caso a caso — potencial moderado";
  if (r.pa > 0) return "Monitorar — baixo potencial atual";
  return "Sem dados suficientes para classificar";
}

/** Resolve effective ROI parameters (per-process override OR default). */
export function effectiveRoi(p: ProcessWithScore) {
  return {
    hourly_rate_area:
      Number(p.roi_hourly_rate_area ?? DEFAULT_ROI.hourly_rate_area),
    hourly_rate_dev:
      Number(p.roi_hourly_rate_dev ?? DEFAULT_ROI.hourly_rate_dev),
    hours_to_build:
      Number(p.roi_hours_to_build ?? DEFAULT_ROI.hours_to_build),
    working_hours_month:
      Number(p.roi_working_hours_month ?? DEFAULT_ROI.working_hours_month),
  };
}
