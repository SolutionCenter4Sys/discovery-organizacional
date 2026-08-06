"use client";

import { useRef, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Upload,
  Loader2,
  AlertCircle,
  FileText,
  Sparkles,
  CheckCircle2,
} from "lucide-react";
import {
  uploadFlowchartDocument,
  validateFlowchartInput,
} from "@/lib/supabase-queries";
import type { ProcessFlowchart } from "@/types";

interface Props {
  processId: string;
  state: ProcessFlowchart;
  onUpdated: (next: ProcessFlowchart) => void;
}

export function InsufficientState({ processId, state, onUpdated }: Props) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [description, setDescription] = useState("");
  const [uploading, setUploading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  async function handleUpload(files: FileList) {
    setUploading(true);
    setError(null);
    try {
      for (const file of Array.from(files)) {
        await uploadFlowchartDocument(processId, file);
        setUploadedFiles((prev) => [...prev, file.name]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setUploading(false);
    }
  }

  async function handleAnalyze() {
    setAnalyzing(true);
    setError(null);
    try {
      const freeform = description.trim() ? [description.trim()] : [];
      const next = await validateFlowchartInput(processId, freeform);
      onUpdated(next);
      setDescription("");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setAnalyzing(false);
    }
  }

  const missing = state.coherence?.missingAspects ?? [];
  const critical = missing.filter((m) => m.severity === "critical");
  const recommended = missing.filter((m) => m.severity === "recommended");
  const canAnalyze =
    !analyzing &&
    (description.trim().length > 0 || uploadedFiles.length > 0);

  return (
    <div className="space-y-4">
      <Card className="border-foursys-warning/30 bg-foursys-warning/5">
        <CardContent className="p-5 space-y-3">
          <div className="flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-foursys-warning shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-foursys-text">
                Informação insuficiente para gerar o fluxograma AS-IS
              </p>
              <p className="text-xs text-foursys-text-muted mt-0.5">
                O validador de coerência identificou lacunas que precisam ser
                preenchidas antes de prosseguir.
              </p>
              {state.coherence?.rationale && (
                <p className="text-xs text-foursys-text-muted mt-1 italic">
                  {state.coherence.rationale}
                </p>
              )}
            </div>
          </div>

          {critical.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-white/5">
              <p className="text-xs font-medium uppercase tracking-wider text-foursys-text-muted">
                Críticos
              </p>
              {critical.map((m, idx) => (
                <div
                  key={`crit-${idx}`}
                  className="rounded-md border border-foursys-danger/30 bg-foursys-danger/5 px-3 py-2"
                >
                  <div className="flex items-center gap-2 mb-1">
                    <Badge variant="destructive" className="text-[10px]">
                      crítico
                    </Badge>
                    <p className="text-xs font-medium text-foursys-text">
                      {m.aspect}
                    </p>
                  </div>
                  <p className="text-xs text-foursys-text-muted">
                    {m.questionToUser}
                  </p>
                </div>
              ))}
            </div>
          )}

          {recommended.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-medium uppercase tracking-wider text-foursys-text-muted">
                Recomendados
              </p>
              {recommended.map((m, idx) => (
                <div
                  key={`rec-${idx}`}
                  className="rounded-md border border-white/10 bg-white/5 px-3 py-2"
                >
                  <p className="text-xs font-medium text-foursys-text">
                    {m.aspect}
                  </p>
                  <p className="text-xs text-foursys-text-muted">
                    {m.questionToUser}
                  </p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-5 space-y-4">
          <div>
            <p className="text-sm font-medium text-foursys-text mb-1">
              Adicione uma descrição
            </p>
            <p className="text-xs text-foursys-text-muted mb-2">
              Descreva o processo do início ao fim, mencionando atores,
              sistemas, gatilhos e exceções conhecidas.
            </p>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ex: O processo começa quando o cliente envia um e-mail solicitando..."
              className="min-h-32"
            />
          </div>

          <div className="border-t border-white/5 pt-4">
            <p className="text-sm font-medium text-foursys-text mb-1">
              Ou envie documentos (PDF / TXT / Imagem de fluxograma)
            </p>
            <p className="text-xs text-foursys-text-muted mb-2">
              Fluxogramas, SOPs, manuais, procedimentos ou imagens PNG/JPG de diagramas.
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.txt,.png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
              multiple
              className="hidden"
              onChange={(e) => {
                const files = e.target.files;
                if (files && files.length > 0) handleUpload(files);
                e.target.value = "";
              }}
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading || analyzing}
            >
              {uploading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />
                  Enviando…
                </>
              ) : (
                <>
                  <Upload className="h-3.5 w-3.5 mr-1" />
                  Selecionar arquivo(s)
                </>
              )}
            </Button>

            {uploadedFiles.length > 0 && (
              <div className="mt-3 space-y-1">
                {uploadedFiles.map((name, idx) => (
                  <div
                    key={`${name}-${idx}`}
                    className="flex items-center gap-2 text-xs text-foursys-success"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <FileText className="h-3.5 w-3.5" />
                    <span className="truncate">{name}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {error && (
            <p className="text-xs text-foursys-danger">{error}</p>
          )}

          <div className="flex items-center justify-end pt-2">
            <Button
              variant="accent"
              size="sm"
              onClick={handleAnalyze}
              disabled={!canAnalyze}
            >
              {analyzing ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />
                  Validando…
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5 mr-1" />
                  Validar informações
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
