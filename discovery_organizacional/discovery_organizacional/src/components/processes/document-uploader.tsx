"use client";

import { useState, useRef, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Upload,
  FileText,
  Loader2,
  CheckCircle2,
  Trash2,
  X,
  Sparkles,
} from "lucide-react";
import { upsertResponse } from "@/lib/supabase-queries";
import { QUESTIONS } from "@/lib/questions";
import {
  DUPLICATE_DOCUMENT_MESSAGE,
  isExactDocumentDuplicate,
} from "@/lib/documents/duplicate-upload";

import type { ProcessDocumentListItem } from "@/types";

export interface DocAnalysisResult {
  pre_filled_answers?: Array<{
    questionNumber: number;
    answer: string;
    score: number | null;
    confidence: string;
  }>;
  process_name?: string;
  process_summary?: string;
  steps?: Array<{ order: number; description: string; system?: string }>;
}

interface AnalyzedFile {
  name: string;
  analysis: DocAnalysisResult | null;
  answersCount: number;
  error?: string;
}

interface DocumentUploaderProps {
  processId: string;
  existingDocuments?: ProcessDocumentListItem[];
  onAnalysisComplete?: (analyses: DocAnalysisResult[]) => void;
  onAnswersPersisted?: (count: number) => void;
}

type AnalysisStage = "idle" | "uploading" | "extracting" | "analyzing" | "saving" | "done";

const STAGE_LABELS: Record<AnalysisStage, string> = {
  idle: "",
  uploading: "Enviando documento...",
  extracting: "Extraindo texto...",
  analyzing: "Analisando com IA...",
  saving: "Salvando respostas...",
  done: "Concluído",
};

export function DocumentUploader({
  processId,
  existingDocuments = [],
  onAnalysisComplete,
  onAnswersPersisted,
}: DocumentUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dropRef = useRef<HTMLDivElement>(null);

  const [files, setFiles] = useState<File[]>([]);
  const [analyzedFiles, setAnalyzedFiles] = useState<AnalyzedFile[]>([]);
  const [stage, setStage] = useState<AnalysisStage>("idle");
  const [currentFile, setCurrentFile] = useState<string>("");
  const [dragging, setDragging] = useState(false);

  const acceptFile = useCallback((f: File) => {
    return (
      f.type === "application/pdf" ||
      f.type === "text/plain" ||
      f.type === "image/png" ||
      f.type === "image/jpeg" ||
      f.type === "image/jpg" ||
      f.type === "image/webp" ||
      f.name.endsWith(".pdf") ||
      f.name.endsWith(".txt") ||
      f.name.endsWith(".png") ||
      f.name.endsWith(".jpg") ||
      f.name.endsWith(".jpeg") ||
      f.name.endsWith(".webp")
    );
  }, []);

  function filterNewFiles(selected: File[]): File[] {
    return selected.filter((f) => {
      if (!acceptFile(f)) return false;
      if (isExactDocumentDuplicate(f.name, f.size, existingDocuments)) {
        return false;
      }
      return true;
    });
  }

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const selected = filterNewFiles(Array.from(e.target.files || []));
    const skipped =
      (e.target.files?.length ?? 0) - selected.length;
    if (skipped > 0) {
      // toast via result on analyze — show immediate feedback
    }
    if (selected.length > 0) {
      setFiles((prev) => [...prev, ...selected]);
    } else if (skipped > 0) {
      setAnalyzedFiles((prev) => [
        ...prev,
        {
          name: e.target.files?.[0]?.name ?? "arquivo",
          analysis: null,
          answersCount: 0,
          error: DUPLICATE_DOCUMENT_MESSAGE,
        },
      ]);
    }
    e.target.value = "";
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragging(false);
    const dropped = filterNewFiles(Array.from(e.dataTransfer.files));
    const totalDropped = e.dataTransfer.files.length;
    if (dropped.length > 0) {
      setFiles((prev) => [...prev, ...dropped]);
    }
    if (totalDropped > dropped.length) {
      setAnalyzedFiles((prev) => [
        ...prev,
        {
          name: "arquivo duplicado",
          analysis: null,
          answersCount: 0,
          error: DUPLICATE_DOCUMENT_MESSAGE,
        },
      ]);
    }
  }

  function removeFile(idx: number) {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleAnalyze() {
    if (files.length === 0) return;

    const results: AnalyzedFile[] = [];
    const analyses: DocAnalysisResult[] = [];
    let totalAnswers = 0;

    for (const file of files) {
      setCurrentFile(file.name);
      setStage("uploading");

      const alreadyAnalyzed = existingDocuments.some(
        (d) => d.file_name === file.name && d.has_extracted_text
      );
      if (alreadyAnalyzed) {
        results.push({
          name: file.name,
          analysis: null,
          answersCount: 0,
          error: "Já analisado — use Re-analisar na biblioteca",
        });
        continue;
      }

      if (isExactDocumentDuplicate(file.name, file.size, existingDocuments)) {
        results.push({
          name: file.name,
          analysis: null,
          answersCount: 0,
          error: DUPLICATE_DOCUMENT_MESSAGE,
        });
        continue;
      }

      try {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("process_id", processId);

        setStage("extracting");
        const res = await fetch("/api/document-analysis", {
          method: "POST",
          body: formData,
        });

        setStage("analyzing");

        if (!res.ok) {
          const body = (await res.json().catch(() => null)) as { error?: string } | null;
          results.push({
            name: file.name,
            analysis: null,
            answersCount: 0,
            error: body?.error || "Erro ao analisar documento",
          });
          continue;
        }

        const { analysis } = await res.json();
        const answersCount = analysis?.pre_filled_answers?.length || 0;

        setStage("saving");

        if (analysis?.pre_filled_answers) {
          for (const ans of analysis.pre_filled_answers) {
            const q = QUESTIONS.find(
              (qq) => qq.number === ans.questionNumber
            );
            if (!q) continue;
            try {
              await upsertResponse({
                process_id: processId,
                question_number: ans.questionNumber,
                question_key: q.key,
                category: q.category || "",
                answer: ans.answer,
                score: ans.score ?? null,
                ai_suggested_score: ans.score ?? null,
                observations: `[Via documento: ${file.name}] Confiança: ${ans.confidence || "N/A"}`,
              });
            } catch {
              // continue
            }
          }
          totalAnswers += answersCount;
        }

        analyses.push(analysis);
        results.push({ name: file.name, analysis, answersCount });
      } catch {
        results.push({
          name: file.name,
          analysis: null,
          answersCount: 0,
          error: "Erro inesperado",
        });
      }
    }

    setStage("done");
    setCurrentFile("");
    setAnalyzedFiles((prev) => [...prev, ...results]);
    setFiles([]);

    onAnalysisComplete?.(analyses);
    if (totalAnswers > 0) onAnswersPersisted?.(totalAnswers);
  }

  const totalQuestionsCount = QUESTIONS.filter((q) => q.type !== "calculated").length;
  const totalPrefilled = analyzedFiles.reduce(
    (s, f) => s + f.answersCount,
    0
  );

  return (
    <div className="space-y-4">
      {/* Drop zone */}
      {stage === "idle" || stage === "done" ? (
        <div
          ref={dropRef}
          className={`relative rounded-lg border-2 border-dashed p-8 text-center transition-colors ${
            dragging
              ? "border-primary bg-primary/5"
              : "border-muted-foreground/25 hover:border-primary/50"
          }`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
        >
          <Upload className="h-8 w-8 mx-auto text-muted-foreground/50 mb-3" />
          <p className="text-sm font-medium">
            Arraste seus documentos aqui
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            Fluxogramas, SOPs, manuais, procedimentos (PDF, TXT ou imagem PNG/JPG)
          </p>
          <Button
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={() => fileInputRef.current?.click()}
          >
            Selecionar Arquivos
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.txt,.png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
            multiple
            className="hidden"
            onChange={handleFileSelect}
          />
        </div>
      ) : (
        /* Progress bar during analysis */
        <div className="rounded-lg border p-6 space-y-3">
          <div className="flex items-center gap-3">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium">
                {STAGE_LABELS[stage]}
              </p>
              {currentFile && (
                <p className="text-xs text-muted-foreground truncate">
                  {currentFile}
                </p>
              )}
            </div>
          </div>
          <div className="flex gap-1">
            {(["uploading", "extracting", "analyzing", "saving"] as const).map(
              (s) => (
                <div
                  key={s}
                  className={`h-1.5 flex-1 rounded-full transition-colors ${
                    stage === s
                      ? "bg-primary animate-pulse"
                      : (["uploading", "extracting", "analyzing", "saving"].indexOf(stage) >
                          ["uploading", "extracting", "analyzing", "saving"].indexOf(s))
                        ? "bg-primary"
                        : "bg-muted"
                  }`}
                />
              )
            )}
          </div>
        </div>
      )}

      {/* Pending files */}
      {files.length > 0 && (
        <div className="space-y-2">
          {files.map((file, idx) => (
            <div
              key={`${file.name}-${idx}`}
              className="flex items-center justify-between rounded-md border px-3 py-2"
            >
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                <span className="text-sm truncate">{file.name}</span>
                <span className="text-xs text-muted-foreground shrink-0">
                  {(file.size / 1024).toFixed(0)} KB
                </span>
              </div>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => removeFile(idx)}
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>
          ))}
          <Button
            onClick={handleAnalyze}
            disabled={stage !== "idle" && stage !== "done"}
            className="w-full"
          >
            <Sparkles className="h-4 w-4 mr-1" />
            Analisar {files.length} documento{files.length !== 1 ? "s" : ""} com IA
          </Button>
        </div>
      )}

      {/* Analyzed files */}
      {analyzedFiles.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
            Documentos analisados
          </p>
          {analyzedFiles.map((af, idx) => (
            <div
              key={`analyzed-${idx}`}
              className="flex items-center justify-between rounded-md border px-3 py-2"
            >
              <div className="flex items-center gap-2 min-w-0">
                {af.error ? (
                  <Trash2 className="h-4 w-4 text-destructive shrink-0" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 text-foursys-success shrink-0" />
                )}
                <span className="text-sm truncate">{af.name}</span>
              </div>
              {af.error ? (
                <Badge variant="outline" className="text-destructive border-destructive/30 text-xs">
                  {af.error}
                </Badge>
              ) : (
                <Badge variant="success" className="text-xs">
                  {af.answersCount} resposta{af.answersCount !== 1 ? "s" : ""}
                </Badge>
              )}
            </div>
          ))}

          {totalPrefilled > 0 && (
            <div className="rounded-lg border border-foursys-success/30 bg-foursys-success/10 p-4 mt-2">
              <div className="flex items-start gap-3">
                <Sparkles className="h-5 w-5 text-foursys-success shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-foursys-success">
                    {totalPrefilled} de {totalQuestionsCount} perguntas
                    respondidas automaticamente
                  </p>
                  <p className="text-xs text-foursys-text-muted mt-1">
                    A IA extraiu informações dos documentos. Inicie o Quick Scan
                    para completar as perguntas restantes.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
