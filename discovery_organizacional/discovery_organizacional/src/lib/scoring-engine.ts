import type { ProcessScore, ScoreCategory, ScoringResult } from "@/types";
import { getQuestionsByCategory } from "./questions";

// Category weights from "Cálculo PA" sheet
// These represent how much each category contributes to the overall PA score
const CATEGORY_WEIGHTS: Record<ScoreCategory, number> = {
  frequency: 0.05,
  bottleneck: 0.1,
  info_quality: 0.28,
  data_complexity: 0.45,
  technology: 0.12,
  stability: 0.0,
  business_impact: 0.0,
};

/** Coerce valores numéricos vindos do PostgreSQL (node-pg retorna NUMERIC como string). */
export function coerceScoreNumber(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

/** Normaliza ProcessScore após upsert/API — evita crash em `.toFixed()` na UI. */
export function normalizeProcessScore(score: ProcessScore): ProcessScore {
  return {
    ...score,
    stability_score: coerceScoreNumber(score.stability_score),
    data_complexity_score: coerceScoreNumber(score.data_complexity_score),
    info_quality_score: coerceScoreNumber(score.info_quality_score),
    bottleneck_score: coerceScoreNumber(score.bottleneck_score),
    technology_score: coerceScoreNumber(score.technology_score),
    frequency_score: coerceScoreNumber(score.frequency_score),
    automation_potential: coerceScoreNumber(score.automation_potential),
    fte_weekly: coerceScoreNumber(score.fte_weekly),
    fte_annual: coerceScoreNumber(score.fte_annual),
    roi_annual:
      score.roi_annual == null ? null : coerceScoreNumber(score.roi_annual),
  };
}

export const CATEGORY_LABELS: Record<ScoreCategory, string> = {
  stability: "Estabilidade",
  data_complexity: "Complexidade dos Dados",
  info_quality: "Qualidade da Informação",
  bottleneck: "Gargalos",
  technology: "Tecnologia",
  frequency: "Frequência e Prazo",
  business_impact: "Impacto no Negócio",
};

// Automation coverage multiplier
const COVERAGE_WEIGHTS = {
  low: 0.6,
  medium: 0.8,
  high: 1.0,
} as const;

// Minutes per period (from "Conversões" sheet)
const PERIOD_MINUTES: Record<string, number> = {
  "Diário": 480,
  "Semanal": 2400,
  "Mensal": 10400,
  "Trimestral": 31200,
  "Semestral": 62400,
  "Anual": 124800,
};

// ftePerPeriod already equals the correct weekly FTE fraction for every periodicity,
// because PERIOD_MINUTES for each period equals (occurrences_per_week × 2400 min/week).
// e.g. Diário: 480 = 2400/5, Mensal: 10400 ≈ 4.333×2400, etc.
// Multiplier is kept at 1 for all cases — do NOT change these values.
const PERIOD_TO_WEEKLY_MULTIPLIER: Record<string, number> = {
  "Diário": 1,
  "Semanal": 1,
  "Mensal": 1,
  "Trimestral": 1,
  "Semestral": 1,
  "Anual": 1,
};

// Working days/occurrences per year for each periodicity
const OCCURRENCES_PER_YEAR: Record<string, number> = {
  "Diário": 260,
  "Semanal": 52,
  "Mensal": 12,
  "Trimestral": 4,
  "Semestral": 2,
  "Anual": 1,
};

export interface QuestionScores {
  [questionNumber: number]: number;
}

export interface FTEInputs {
  numCollaborators: number;
  periodicity: string;
  frequencyCount: number;
  /** Minutos por execução (Q33). */
  executionTimeMinutes: number;
}

export interface ROIInputs {
  hourlyRateArea: number;
  hourlyRateDev: number;
  hoursToBuiltRobot: number;
  workingHoursPerMonth: number;
}

/**
 * Calculates the weighted score for a single category.
 * Each question within a category has its own weight (weightInCategory),
 * and the score is the weighted sum of individual question scores.
 */
export function calculateCategoryScore(
  category: ScoreCategory,
  scores: QuestionScores
): number {
  const questions = getQuestionsByCategory(category);
  let weightedSum = 0;
  let totalWeight = 0;

  for (const q of questions) {
    const score = scores[q.number];
    if (score != null && score > 0) {
      weightedSum += score * q.weightInCategory;
      totalWeight += q.weightInCategory;
    }
  }

  if (totalWeight === 0) return 0;

  // If some questions are unanswered, normalize to answered weight
  const allWeight = questions.reduce((sum, q) => sum + q.weightInCategory, 0);
  if (totalWeight < allWeight) {
    return (weightedSum / totalWeight) * totalWeight;
  }

  return weightedSum;
}

/**
 * Calculates the Automation Potential (PA).
 * PA = sum of (category_score × category_weight) for all categories
 *
 * The result is a value between 0 and 5, where higher = more suitable for automation.
 */
export function calculateAutomationPotential(
  categoryScores: Record<ScoreCategory, number>
): number {
  let pa = 0;
  for (const [category, weight] of Object.entries(CATEGORY_WEIGHTS)) {
    pa += (categoryScores[category as ScoreCategory] || 0) * weight;
  }
  return Math.round(pa * 1000) / 1000;
}

/**
 * Determines automation coverage level based on category scores.
 */
export function determineAutomationCoverage(
  categoryScores: Record<ScoreCategory, number>
): "low" | "medium" | "high" {
  const avgScore =
    Object.values(categoryScores).reduce((s, v) => s + v, 0) /
    Object.values(categoryScores).filter((v) => v > 0).length;

  if (avgScore >= 3.5) return "high";
  if (avgScore >= 2.5) return "medium";
  return "low";
}

/**
 * Calculates FTE (Full Time Equivalent).
 * FTE = collaborators × frequency × time_per_execution / total_period_minutes
 */
export function calculateFTE(inputs: FTEInputs): {
  ftePerPeriod: number;
  fteWeekly: number;
  fteAnnual: number;
  hoursPerWeek: number;
  hoursPerYear: number;
} {
  const periodMinutes = PERIOD_MINUTES[inputs.periodicity];
  if (!periodMinutes) {
    return { ftePerPeriod: 0, fteWeekly: 0, fteAnnual: 0, hoursPerWeek: 0, hoursPerYear: 0 };
  }

  const totalMinutes =
    inputs.numCollaborators *
    inputs.frequencyCount *
    inputs.executionTimeMinutes;

  const ftePerPeriod = totalMinutes / periodMinutes;
  const weeklyMultiplier = PERIOD_TO_WEEKLY_MULTIPLIER[inputs.periodicity] || 1;
  // fteWeekly = fraction of one person's full work week consumed by this process
  const fteWeekly = ftePerPeriod * weeklyMultiplier;
  // fteAnnual = fraction of one person-year consumed (same FTE fraction, annual basis)
  // equals fteWeekly because the fraction is dimensionless and period-invariant
  const fteAnnual = fteWeekly;

  const occurrencesPerYear = OCCURRENCES_PER_YEAR[inputs.periodicity] || 1;
  const hoursPerYear = (totalMinutes * occurrencesPerYear) / 60;
  const hoursPerWeek = hoursPerYear / 52;

  return {
    ftePerPeriod: Math.round(ftePerPeriod * 1000000) / 1000000,
    fteWeekly: Math.round(fteWeekly * 1000000) / 1000000,
    fteAnnual: Math.round(fteAnnual * 1000000) / 1000000,
    hoursPerWeek: Math.round(hoursPerWeek * 100) / 100,
    hoursPerYear: Math.round(hoursPerYear * 10) / 10,
  };
}

/**
 * Calculates ROI (Return on Investment).
 * Saving = FTE_annual × working_hours_per_month × 12 × hourly_rate_area
 * Cost = hourly_rate_dev × hours_to_build
 * ROI = Saving - Cost
 */
export function calculateROI(
  fteAnnual: number,
  roiInputs: ROIInputs
): {
  savingAnnual: number;
  devCost: number;
  roiAnnual: number;
  paybackMonths: number | null;
} {
  const annualHours = fteAnnual * roiInputs.workingHoursPerMonth * 12;
  const savingAnnual = annualHours * roiInputs.hourlyRateArea;
  const devCost = roiInputs.hourlyRateDev * roiInputs.hoursToBuiltRobot;
  const roiAnnual = savingAnnual - devCost;

  let paybackMonths: number | null = null;
  if (savingAnnual > 0) {
    const monthlySaving = savingAnnual / 12;
    paybackMonths = Math.ceil(devCost / monthlySaving);
  }

  return {
    savingAnnual: Math.round(savingAnnual * 100) / 100,
    devCost: Math.round(devCost * 100) / 100,
    roiAnnual: Math.round(roiAnnual * 100) / 100,
    paybackMonths,
  };
}

/**
 * Full scoring pipeline: takes question scores and FTE inputs,
 * returns the complete scoring result.
 */
export function calculateFullScore(
  scores: QuestionScores,
  fteInputs: FTEInputs,
  roiInputs?: ROIInputs
): ScoringResult & {
  ftePerPeriod: number;
  roiDetails?: {
    savingAnnual: number;
    devCost: number;
    roiAnnual: number;
    paybackMonths: number | null;
  };
} {
  const categories: ScoreCategory[] = [
    "stability",
    "data_complexity",
    "info_quality",
    "bottleneck",
    "technology",
    "frequency",
  ];

  const categoryScores = {} as Record<ScoreCategory, number>;
  for (const cat of categories) {
    categoryScores[cat] = calculateCategoryScore(cat, scores);
  }

  const automationPotential = calculateAutomationPotential(categoryScores);
  const automationCoverage = determineAutomationCoverage(categoryScores);
  const fte = calculateFTE(fteInputs);

  let roiDetails;
  if (roiInputs) {
    roiDetails = calculateROI(fte.fteAnnual, roiInputs);
  }

  return {
    categoryScores,
    automationPotential,
    automationCoverage,
    fteWeekly: fte.fteWeekly,
    fteAnnual: fte.fteAnnual,
    ftePerPeriod: fte.ftePerPeriod,
    roiAnnual: roiDetails?.roiAnnual ?? null,
    roiDetails,
  };
}

/**
 * Classifies development complexity based on PA score.
 */
export function classifyDevComplexity(
  automationPotential: number
): "Baixa" | "Média" | "Alta" {
  if (automationPotential >= 3.5) return "Baixa";
  if (automationPotential >= 2.0) return "Média";
  return "Alta";
}

/**
 * Returns a prioritization ranking for multiple processes.
 * Higher score = should be automated first.
 */
export function rankProcesses(
  processes: Array<{
    id: string;
    name: string;
    automationPotential: number;
    fteAnnual: number;
    roiAnnual: number | null;
    automationCoverage: "low" | "medium" | "high";
    businessImpactScore?: number;
  }>
): Array<{
  id: string;
  name: string;
  priorityScore: number;
  rank: number;
  automationPotential: number;
  fteAnnual: number;
  roiAnnual: number | null;
}> {
  const coverageMultiplier = COVERAGE_WEIGHTS;

  const scored = processes.map((p) => {
    const paNormalized = p.automationPotential / 5;
    const coverageMult = coverageMultiplier[p.automationCoverage];
    const fteImpact = Math.min(p.fteAnnual, 10) / 10;
    const bizImpact = (p.businessImpactScore || 0) / 5;

    // Composite: Technical Viability (40%) + Financial Impact (30%) + Business Impact (30%)
    const priorityScore =
      paNormalized * 0.4 * coverageMult +
      fteImpact * 0.15 +
      (p.roiAnnual && p.roiAnnual > 0 ? 0.15 : 0) +
      bizImpact * 0.3;

    return {
      id: p.id,
      name: p.name,
      priorityScore: Math.round(priorityScore * 1000) / 1000,
      rank: 0,
      automationPotential: p.automationPotential,
      fteAnnual: p.fteAnnual,
      roiAnnual: p.roiAnnual,
    };
  });

  scored.sort((a, b) => b.priorityScore - a.priorityScore);
  scored.forEach((s, i) => (s.rank = i + 1));

  return scored;
}

/**
 * Calculates the composite Business Impact Score from Q35-Q39.
 */
export function calculateBusinessImpact(scores: QuestionScores): {
  timeToMarket: number;
  errorReduction: number;
  complianceRisk: number;
  customerExperience: number;
  scalability: number;
  composite: number;
} {
  const timeToMarket = scores[35] || 0;
  const errorReduction = scores[36] || 0;
  const complianceRisk = scores[37] || 0;
  const customerExperience = scores[38] || 0;
  const scalability = scores[39] || 0;

  const composite =
    timeToMarket * 0.25 +
    errorReduction * 0.2 +
    complianceRisk * 0.2 +
    customerExperience * 0.15 +
    scalability * 0.2;

  return {
    timeToMarket,
    errorReduction,
    complianceRisk,
    customerExperience,
    scalability,
    composite: Math.round(composite * 1000) / 1000,
  };
}

/**
 * Calculates the overall Priority Score combining all dimensions.
 * Used for the final ranking in the dashboard.
 */
export function calculatePriorityScore(
  automationPotential: number,
  fteAnnual: number,
  roiAnnual: number | null,
  businessImpactComposite: number,
  automationCoverage: "low" | "medium" | "high"
): number {
  const paNormalized = automationPotential / 5;
  const coverageMult = COVERAGE_WEIGHTS[automationCoverage];
  const fteImpact = Math.min(fteAnnual, 10) / 10;
  const bizImpact = businessImpactComposite / 5;

  const score =
    paNormalized * 0.4 * coverageMult +
    fteImpact * 0.15 +
    (roiAnnual && roiAnnual > 0 ? 0.15 : 0) +
    bizImpact * 0.3;

  return Math.round(score * 1000) / 1000;
}
