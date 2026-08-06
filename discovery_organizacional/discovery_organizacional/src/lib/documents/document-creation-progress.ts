import type { ImportProgressEvent, ImportStageId } from "@/lib/import/import-progress";

/**
 * Progresso do pipeline multi-doc mapeado para etapas do ImportProgressOverlay.
 */
export function documentCreationProgress(
  fileIndex: number,
  totalFiles: number,
  stage: "upload" | "extract" | "analyze" | "persist" | "complete",
  fileName?: string
): ImportProgressEvent {
  const fileSlice = 100 / Math.max(totalFiles, 1);
  const stageOffsets = {
    upload: 0,
    extract: 0.15,
    analyze: 0.45,
    persist: 0.75,
    complete: 1,
  } as const;

  const base =
    fileIndex * fileSlice + fileSlice * stageOffsets[stage];
  const percent = Math.min(100, Math.round(stage === "complete" ? 100 : base));

  const stageMap: Record<typeof stage, ImportStageId> = {
    upload: "upload",
    extract: "extract",
    analyze: "validate",
    persist: "persist",
    complete: "complete",
  };

  const labels: Record<typeof stage, string> = {
    upload: "Recebendo arquivos",
    extract: fileName
      ? `Extraindo texto — ${fileName}`
      : "Extraindo texto do documento",
    analyze: fileName
      ? `Analisando com IA — ${fileName}`
      : "Analisando documentos com IA",
    persist: fileName
      ? `Salvando respostas — ${fileName}`
      : "Salvando respostas do discovery",
    complete: "Análise concluída",
  };

  return {
    stage: stageMap[stage],
    label: labels[stage],
    percent,
  };
}
