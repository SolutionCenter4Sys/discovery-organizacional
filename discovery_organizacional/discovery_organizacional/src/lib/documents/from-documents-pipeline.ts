import { createProcess, updateProcess } from "@/lib/db/queries";
import type { Process } from "@/types";
import { storeDocumentFromBuffer } from "@/lib/documents/store-document-from-buffer";
import {
  runDocumentAnalysis,
  DocumentAnalysisError,
} from "@/lib/documents/run-document-analysis";
import { persistAnalysisPrefill } from "@/lib/documents/persist-analysis-prefill";
import { pickBestProcessName } from "@/lib/documents/pick-process-name";
import { documentCreationProgress } from "@/lib/documents/document-creation-progress";
import type { DocumentAnalysisResult } from "@/lib/documents/document-analysis-types";
import type { SupportedMime } from "@/lib/documents/extract-text";
import type { ImportProgressEvent } from "@/lib/import/import-progress";

export interface FromDocumentsFileInput {
  fileName: string;
  buffer: Buffer;
  mimeType: SupportedMime;
}

export interface FromDocumentsFileResult {
  fileName: string;
  fileKey: string;
  analysis: DocumentAnalysisResult;
  prefillCount: number;
}

export interface FromDocumentsPipelineInput {
  files: FromDocumentsFileInput[];
  processName?: string;
  campaignId?: string;
  userId: string;
  onProgress?: (event: ImportProgressEvent) => void;
}

export interface FromDocumentsPipelineResult {
  process: Process;
  files: FromDocumentsFileResult[];
  suggestedProcessName: string | null;
  totalPrefillCount: number;
}

function fallbackProcessName(files: FromDocumentsFileInput[]): string {
  const first = files[0]?.fileName ?? "Novo processo";
  return first.replace(/\.[^.]+$/, "") || "Novo processo";
}

async function analyzeBuffer(
  buffer: Buffer,
  mimeType: SupportedMime,
  fileName: string,
  extractedText: string
): Promise<DocumentAnalysisResult> {
  if (mimeType === "application/pdf" && !extractedText.trim()) {
    const pdfBase64 = buffer.toString("base64");
    return runDocumentAnalysis({
      documentText: "",
      fileName,
      pdfBase64,
    });
  }

  return runDocumentAnalysis({
    documentText: extractedText,
    fileName,
  });
}

export async function runFromDocumentsPipeline(
  input: FromDocumentsPipelineInput
): Promise<FromDocumentsPipelineResult> {
  const { files, campaignId, userId, onProgress } = input;
  const total = files.length;

  if (total === 0) {
    throw new Error("Pelo menos um arquivo é obrigatório");
  }

  onProgress?.(documentCreationProgress(0, total, "upload"));

  const initialName = input.processName?.trim() || fallbackProcessName(files);

  const process = await createProcess({
    campaign_id: campaignId ?? "",
    process_name: initialName,
    creation_method: "ai_text",
    process_stage: "created",
    createdByUserId: userId,
  });

  const results: FromDocumentsFileResult[] = [];
  const analyses: DocumentAnalysisResult[] = [];
  let totalPrefillCount = 0;

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    onProgress?.(documentCreationProgress(i, total, "extract", file.fileName));

    const stored = await storeDocumentFromBuffer({
      processId: process.id,
      fileName: file.fileName,
      buffer: file.buffer,
      mimeType: file.mimeType,
    });

    onProgress?.(documentCreationProgress(i, total, "analyze", file.fileName));

    let analysis: DocumentAnalysisResult;
    try {
      analysis = await analyzeBuffer(
        file.buffer,
        file.mimeType,
        file.fileName,
        stored.extractedText
      );
    } catch (err) {
      if (err instanceof DocumentAnalysisError) {
        throw err;
      }
      throw new Error(
        err instanceof Error ? err.message : "Falha na análise do documento"
      );
    }

    onProgress?.(documentCreationProgress(i, total, "persist", file.fileName));

    const prefillCount = await persistAnalysisPrefill(
      process.id,
      file.fileName,
      analysis
    );

    analyses.push(analysis);
    totalPrefillCount += prefillCount;
    results.push({
      fileName: file.fileName,
      fileKey: stored.fileKey,
      analysis,
      prefillCount,
    });
  }

  onProgress?.(documentCreationProgress(total, total, "complete"));

  const suggestedProcessName = pickBestProcessName(analyses);
  let finalProcess = process;

  if (!input.processName?.trim() && suggestedProcessName) {
    finalProcess = await updateProcess(process.id, {
      process_name: suggestedProcessName,
    });
  }

  return {
    process: finalProcess,
    files: results,
    suggestedProcessName,
    totalPrefillCount,
  };
}
