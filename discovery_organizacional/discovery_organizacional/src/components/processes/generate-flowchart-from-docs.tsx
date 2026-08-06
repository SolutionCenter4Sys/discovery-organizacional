"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AlertCircle, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import {
  generateFlowchartFromDocs,
  previewFlowchartFromDocs,
} from "@/lib/supabase-queries";
import { ConsolidatedInputEditor } from "@/components/processes/flowchart/consolidated-input-editor";
import { ImportProgressOverlay } from "@/components/processes/flowchart/import-progress-panel";
import { useImportProgressUi } from "@/hooks/use-import-progress-ui";
import type {
  ConsolidatedInput,
  DocumentConflict,
  ProcessDocumentListItem,
  ProcessFlowchart,
} from "@/types";

interface Props {
  processId: string;
  documents: ProcessDocumentListItem[];
}

function hasAnalyzedDocs(documents: ProcessDocumentListItem[]): boolean {
  return documents.some((d) => d.has_extracted_text);
}

function buildPreviewFlowchartState(
  processId: string,
  consolidated: ConsolidatedInput
): ProcessFlowchart {
  const now = new Date().toISOString();
  return {
    id: "preview",
    process_id: processId,
    version: 0,
    status: "coherent",
    consolidated_input: consolidated,
    coherence: null,
    review_form: null,
    review_answers: null,
    mermaid_definition: null,
    systems: consolidated.systems,
    approved_at: null,
    created_at: now,
    updated_at: now,
    reactflow_json: null,
    source_type: "ai",
    source_ref: null,
    imported_at: null,
    layout_mode: "swimlane",
    edit_generation: 0,
    version_change_note: null,
    published_by: null,
  };
}

export function GenerateFlowchartFromDocsButton({
  processId,
  documents,
}: Props) {
  const router = useRouter();
  const importProgress = useImportProgressUi({ includePersist: false });
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [previewState, setPreviewState] = useState<ProcessFlowchart | null>(
    null
  );
  const [documentCount, setDocumentCount] = useState(0);
  const [conflicts, setConflicts] = useState<DocumentConflict[]>([]);
  const [error, setError] = useState<string | null>(null);

  const enabled = hasAnalyzedDocs(documents);
  const analyzedCount = useMemo(
    () => documents.filter((d) => d.has_extracted_text).length,
    [documents]
  );

  async function openPreview() {
    setLoadingPreview(true);
    setError(null);
    importProgress.begin("validate");
    try {
      const preview = await previewFlowchartFromDocs(processId);
      setPreviewState(
        buildPreviewFlowchartState(processId, preview.consolidated_input)
      );
      setDocumentCount(preview.documentCount);
      setConflicts([]);
      setDrawerOpen(true);
      importProgress.succeed();
      window.setTimeout(() => importProgress.reset(), 600);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
      importProgress.fail(message);
      toast.error(message);
    } finally {
      setLoadingPreview(false);
    }
  }

  async function runGenerate(confirmOverwrite: boolean) {
    if (!previewState) return;
    setGenerating(true);
    setError(null);
    setConfirmOpen(false);
    importProgress.begin("extract");
    try {
      const result = await generateFlowchartFromDocs(processId, {
        consolidatedInput: previewState.consolidated_input,
        confirmOverwrite,
      });

      if (result.flowchart.status === "insufficient") {
        const docConflicts =
          result.flowchart.coherence?.documentConflicts ?? [];
        setConflicts(docConflicts);
        setPreviewState(result.flowchart);
        importProgress.fail(
          docConflicts.length > 0
            ? "Conflitos entre documentos — revise o input consolidado."
            : "Informação insuficiente para gerar o fluxograma."
        );
        toast.warning(
          "Revise o input consolidado antes de gerar novamente."
        );
        return;
      }

      importProgress.succeed();
      setDrawerOpen(false);
      toast.success("Fluxograma gerado a partir dos documentos.");
      router.push(`/processes/${processId}?tab=fluxo&fitView=1`);
      router.refresh();
      window.setTimeout(() => importProgress.reset(), 800);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (message.includes("→ 409:")) {
        setConfirmOpen(true);
        importProgress.reset();
        return;
      }
      setError(message);
      importProgress.fail(message);
      toast.error(message);
    } finally {
      setGenerating(false);
    }
  }

  return (
    <>
      <ImportProgressOverlay
        state={importProgress.state}
        onDismiss={importProgress.reset}
      />

      <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/10">
        <div className="text-xs text-muted-foreground">
          {enabled
            ? `${analyzedCount} documento(s) pronto(s) para gerar fluxograma`
            : "Envie e analise documentos para habilitar a geração"}
        </div>
        <Button
          variant="accent"
          size="sm"
          disabled={!enabled || loadingPreview || generating}
          title={
            enabled
              ? "Consolidar documentos e gerar fluxograma AS-IS"
              : "Necessário ao menos 1 documento com texto extraído"
          }
          onClick={() => void openPreview()}
        >
          {loadingPreview ? (
            <>
              <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />
              Consolidando…
            </>
          ) : (
            <>
              <Sparkles className="h-3.5 w-3.5 mr-1" />
              Gerar fluxograma
            </>
          )}
        </Button>
      </div>

      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent
          side="right"
          className="w-full sm:max-w-lg flex flex-col gap-0 p-0"
        >
          <SheetHeader className="border-b border-white/5">
            <SheetTitle>Preview do input consolidado</SheetTitle>
            <SheetDescription>
              Revise a narrativa unificada de {documentCount} documento(s) antes
              de executar os agentes de coerência e geração.
            </SheetDescription>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {conflicts.length > 0 && (
              <div className="rounded-lg border border-foursys-warning/30 bg-foursys-warning/5 p-3 space-y-2">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <AlertCircle className="h-4 w-4 text-foursys-warning" />
                  Conflitos entre documentos
                </div>
                {conflicts.map((c) => (
                  <div
                    key={c.aspect}
                    className="text-xs space-y-1 border-t border-white/5 pt-2 first:border-0 first:pt-0"
                  >
                    <p className="font-medium">{c.aspect}</p>
                    <p className="text-muted-foreground">{c.summary}</p>
                    <div className="flex flex-wrap gap-1">
                      {c.fileNames.map((f) => (
                        <Badge key={f} variant="secondary" className="text-[10px]">
                          {f}
                        </Badge>
                      ))}
                    </div>
                    <p className="italic">{c.questionToUser}</p>
                  </div>
                ))}
              </div>
            )}

            {previewState && (
              <ConsolidatedInputEditor
                processId={processId}
                state={previewState}
                localOnly
                onUpdated={(next) => setPreviewState(next)}
              />
            )}

            {error && (
              <p className="text-xs text-foursys-danger">{error}</p>
            )}
          </div>

          <div className="border-t border-white/5 p-4">
            <Button
              className="w-full"
              variant="accent"
              disabled={!previewState || generating}
              onClick={() => void runGenerate(false)}
            >
              {generating ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />
                  Gerando fluxograma…
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5 mr-1" />
                  Confirmar e gerar
                </>
              )}
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Substituir conteúdo do canvas?</DialogTitle>
            <DialogDescription>
              O fluxograma atual já possui nós no canvas. A geração criará uma
              nova versão; a anterior permanece no histórico (Ver versões).
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>
              Cancelar
            </Button>
            <Button
              variant="accent"
              onClick={() => void runGenerate(true)}
              disabled={generating}
            >
              Substituir e gerar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
