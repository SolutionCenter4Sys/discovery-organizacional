import {
  creepCeilingPercent,
  IMPORT_SIMULATED_MAX_PERCENT,
  IMPORT_STAGE_CREEP_RATES,
  stageFromPercent,
  type ImportStageId,
} from "./import-progress";

/** Etapas longas onde avanço estimado é permitido entre eventos do servidor. */
const CREEPABLE_STAGES = new Set<ImportStageId>(["upload", "detect", "extract"]);

export interface SmoothProgressInput {
  displayPercent: number;
  targetPercent: number;
  targetStageId?: ImportStageId | null;
  failed: boolean;
  active: boolean;
  includePersist?: boolean;
}

export interface SmoothProgressOutput {
  displayPercent: number;
  displayStageId: ImportStageId;
  displayLabel: string;
}

const CHASE_RATE = 0.14;
const MIN_STEP = 0.08;

/**
 * Avança o percentual exibido em direção ao alvo real + estimativa entre eventos.
 * Função pura — testável sem React.
 */
export function advanceSmoothImportProgress(
  input: SmoothProgressInput,
  deltaMs: number
): SmoothProgressOutput {
  const { displayPercent, targetPercent, failed, active, includePersist = true } =
    input;

  if (!active || failed) {
    const stage = stageFromPercent(displayPercent, includePersist);
    return {
      displayPercent,
      displayStageId: stage.id,
      displayLabel: stage.label,
    };
  }

  let next = displayPercent;
  const stage = stageFromPercent(next, includePersist);
  const ceiling = Math.min(
    creepCeilingPercent(stage.id, includePersist),
    IMPORT_SIMULATED_MAX_PERCENT
  );

  const creepRate = IMPORT_STAGE_CREEP_RATES[stage.id] ?? 1;
  const creepTarget = Math.min(
    ceiling,
    next + (creepRate * deltaMs) / 1000
  );

  const targetStage = input.targetStageId ?? stage.id;
  const canCreep =
    targetPercent < 100 &&
    CREEPABLE_STAGES.has(targetStage) &&
    next >= targetPercent - 1;

  const goal = canCreep
    ? Math.min(
        Math.max(targetPercent, creepTarget),
        creepCeilingPercent(targetStage, includePersist)
      )
    : targetPercent;
  const diff = goal - next;

  if (Math.abs(diff) < 0.05) {
    next = goal;
  } else if (diff > 0) {
    next += Math.max(MIN_STEP, diff * CHASE_RATE);
  }

  if (targetPercent >= 100) {
    const snapDiff = 100 - next;
    if (snapDiff > 0) {
      next += Math.max(MIN_STEP * 2, snapDiff * 0.22);
    }
    next = Math.min(100, next);
  } else {
    next = Math.min(next, IMPORT_SIMULATED_MAX_PERCENT);
  }

  const displayStage = stageFromPercent(next, includePersist);
  return {
    displayPercent: next,
    displayStageId: displayStage.id,
    displayLabel: displayStage.label,
  };
}
