"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getCampaigns } from "@/lib/supabase-queries";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { ThemedSelect } from "@/components/ui/themed-select";
import {
  ArrowLeft,
  Upload,
  PenLine,
  Sparkles,
  Loader2,
  FileUp,
  Layers,
  FileText,
  X,
} from "lucide-react";
import Link from "next/link";
import type { Campaign } from "@/types";
import type { ImportErrorDetail } from "@/lib/supabase-queries";
import { consumeImportNdjsonStream, ImportStreamError } from "@/lib/import/import-stream-client";
import { useImportProgressUi } from "@/hooks/use-import-progress-ui";
import { ImportProgressOverlay } from "@/components/processes/flowchart/import-progress-panel";
import { MiroBetaBadge } from "@/components/miro/miro-beta-badge";
import {
  isMiroFeatureEnabled,
  MIRO_FEATURE_DISABLED_MESSAGE,
} from "@/lib/miro/feature";

type CreationMode = "import" | "manual" | "ai" | "doc" | "miro" | null;

interface ProcessFormState {
  name: string;
  campaignId: string;
  description: string;
  file: File | null;
  files: File[];
}

const CREATE_ERROR_FALLBACK =
  "Não foi possível criar o processo. Tente novamente.";

async function readError(res: Response): Promise<string> {
  const body = (await res.json().catch(() => null)) as { error?: string } | null;
  return body?.error ?? CREATE_ERROR_FALLBACK;
}

const DOC_ACCEPT = ".pdf,.docx,.txt,.vtt,application/pdf,text/plain,text/vtt,application/vnd.openxmlformats-officedocument.wordprocessingml.document";

function isSemanticDocFile(f: File): boolean {
  const lower = f.name.toLowerCase();
  return (
    lower.endsWith(".pdf") ||
    lower.endsWith(".docx") ||
    lower.endsWith(".txt") ||
    lower.endsWith(".vtt")
  );
}

const MODES = [
  {
    key: "import" as const,
    title: "Importar fluxo existente",
    description: "Já tem um fluxograma? Importe um PDF, PNG ou imagem e a IA reproduz fielmente.",
    icon: Upload,
    accent: "border-foursys-info/40 hover:border-foursys-info/70 hover:bg-foursys-info/8",
    iconBg: "bg-foursys-info/15",
    iconColor: "text-foursys-info",
    badge: "Topológico",
    badgeClass: "text-foursys-info border-foursys-info/30",
  },
  {
    key: "manual" as const,
    title: "Criar manualmente",
    description: "Monte o fluxo arrastando e conectando etapas no editor visual.",
    icon: PenLine,
    accent: "border-foursys-primary/30 hover:border-foursys-primary/60 hover:bg-foursys-primary/5",
    iconBg: "bg-white/5",
    iconColor: "text-foursys-primary",
    badge: "Total controle",
    badgeClass: "text-foursys-text-dim border-white/10",
  },
  {
    key: "doc" as const,
    title: "Criar a partir de documentos",
    description:
      "Envie SOPs, manuais ou transcrições — a IA preenche o discovery (Q11–Q20).",
    icon: FileText,
    accent:
      "border-foursys-accent/50 hover:border-foursys-accent/80 hover:bg-foursys-accent/10",
    iconBg: "bg-foursys-accent/15",
    iconColor: "text-foursys-accent",
    badge: "Semântico",
    badgeClass: "text-foursys-accent border-foursys-accent/40",
  },
  {
    key: "ai" as const,
    title: "Criar com IA",
    description: "Descreva o processo em texto, ou envie uma transcrição de reunião — a IA gera o fluxo.",
    icon: Sparkles,
    accent: "border-foursys-accent/30 hover:border-foursys-accent/60 hover:bg-foursys-accent/5",
    iconBg: "bg-white/5",
    iconColor: "text-foursys-accent",
    badge: "Recomendado",
    badgeClass: "text-foursys-text-dim border-white/10",
  },
  {
    key: "miro" as const,
    title: "Importar do Miro",
    description: "Selecione um frame do seu board e a IA normaliza para o editor.",
    icon: Layers,
    accent: "border-foursys-warning/30 hover:border-foursys-warning/60 hover:bg-foursys-warning/5",
    iconBg: "bg-white/5",
    iconColor: "text-foursys-warning",
    badge: "Integração",
    badgeClass: "text-foursys-text-dim border-white/10",
  },
];

export default function NewProcessPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const presetCampaignId = searchParams.get("campaignId") ?? "";
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [mode, setMode] = useState<CreationMode>(null);
  const [form, setForm] = useState<ProcessFormState>({
    name: "",
    campaignId: presetCampaignId,
    description: "",
    file: null,
    files: [],
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorDetails, setErrorDetails] = useState<ImportErrorDetail[]>([]);
  const importProgress = useImportProgressUi();

  useEffect(() => {
    getCampaigns().then(setCampaigns).catch(console.error);
  }, []);

  useEffect(() => {
    if (presetCampaignId) {
      setForm((prev) =>
        prev.campaignId === presetCampaignId
          ? prev
          : { ...prev, campaignId: presetCampaignId }
      );
    }
  }, [presetCampaignId]);

  function updateForm(patch: Partial<ProcessFormState>) {
    setForm((prev) => ({ ...prev, ...patch }));
  }

  async function handleCreate() {
    const hasDocFiles = mode === "doc" && form.files.length > 0;
    if (!form.name.trim() && !hasDocFiles) {
      setError("Nome do processo é obrigatório.");
      return;
    }
    if (mode === "doc" && form.files.length === 0) {
      setError("Selecione pelo menos um documento.");
      return;
    }
    setError(null);
    setErrorDetails([]);
    setLoading(true);

    try {
      if (mode === "import") {
        importProgress.begin("upload");
        const res = await fetch("/api/processes/blank", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: form.name,
            campaignId: form.campaignId || undefined,
            creationMethod: "imported",
          }),
        });
        if (!res.ok) {
          const message = await readError(res);
          setError(message);
          importProgress.fail(message);
          return;
        }
        const proc = (await res.json()) as { id: string };

        if (form.file) {
          const fd = new FormData();
          fd.append("file", form.file);
          const importRes = await fetch(
            `/api/processes/from-import?processId=${proc.id}&stream=1`,
            {
              method: "POST",
              credentials: "include",
              body: fd,
            }
          );
          try {
            await consumeImportNdjsonStream(importRes, importProgress.onProgress);
            importProgress.succeed();
            await new Promise((r) => setTimeout(r, 500));
          } catch (err) {
            if (err instanceof ImportStreamError) {
              setError(err.message);
              setErrorDetails(err.details);
              importProgress.fail(err.message, err.details);
            } else {
              const message =
                err instanceof Error ? err.message : CREATE_ERROR_FALLBACK;
              setError(message);
              importProgress.fail(message);
            }
            return;
          }
        }
        importProgress.reset();
        const fitViewSuffix = form.file ? "?fitView=1" : "";
        router.push(`/processes/${proc.id}${fitViewSuffix}`);
      } else if (mode === "manual") {
        const res = await fetch("/api/processes/blank", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: form.name,
            campaignId: form.campaignId || undefined,
            creationMethod: "manual",
          }),
        });
        if (!res.ok) {
          setError(await readError(res));
          return;
        }
        const proc = (await res.json()) as { id: string };
        router.push(`/processes/${proc.id}`);
      } else if (mode === "doc") {
        importProgress.begin("upload");
        const fd = new FormData();
        if (form.name.trim()) fd.append("name", form.name.trim());
        if (form.campaignId) fd.append("campaignId", form.campaignId);
        for (const f of form.files) {
          fd.append("files[]", f);
        }

        const docRes = await fetch("/api/processes/from-documents?stream=1", {
          method: "POST",
          credentials: "include",
          body: fd,
        });

        try {
          const payload = await consumeImportNdjsonStream<{
            id: string;
            suggested_process_name?: string | null;
          }>(docRes, importProgress.onProgress);
          importProgress.succeed();
          await new Promise((r) => setTimeout(r, 500));
          importProgress.reset();
          router.push(`/processes/${payload.id}?tab=docs`);
        } catch (err) {
          if (err instanceof ImportStreamError) {
            setError(err.message);
            importProgress.fail(err.message, err.details);
          } else {
            const message =
              err instanceof Error ? err.message : CREATE_ERROR_FALLBACK;
            setError(message);
            importProgress.fail(message);
          }
          return;
        }
      } else if (mode === "ai") {
        const res = await fetch("/api/processes/from-description", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: form.name,
            description: form.description,
            campaignId: form.campaignId || undefined,
          }),
        });
        if (!res.ok) {
          setError(await readError(res));
          return;
        }
        const proc = (await res.json()) as { id: string };
        router.push(`/processes/${proc.id}`);
      } else if (mode === "miro") {
        if (!isMiroFeatureEnabled()) {
          setError(MIRO_FEATURE_DISABLED_MESSAGE);
          return;
        }
        const res = await fetch("/api/processes/blank", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: form.name,
            campaignId: form.campaignId || undefined,
            creationMethod: "imported",
          }),
        });
        if (!res.ok) {
          setError(await readError(res));
          return;
        }
        const proc = (await res.json()) as { id: string };
        router.push(`/processes/${proc.id}?import=miro`);
      }
    } catch {
      setError(CREATE_ERROR_FALLBACK);
    } finally {
      setLoading(false);
    }
  }

  const selectedMode = MODES.find((m) => m.key === mode);

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <ImportProgressOverlay
        state={importProgress.state}
        includePersist
        title={
          mode === "doc"
            ? "Analisando documentos"
            : "Importando fluxo existente"
        }
        onDismiss={() => {
          importProgress.reset();
          setLoading(false);
        }}
      />

      {/* Header */}
      <div className="flex items-center gap-3">
        <Link
          href={
            presetCampaignId
              ? `/areas/${presetCampaignId}`
              : "/processes"
          }
        >
          <Button variant="ghost" size="icon-sm">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold tracking-tight gradient-text">Novo Processo</h1>
          <p className="text-sm text-foursys-text-muted mt-0.5">Escolha como deseja criar o fluxo</p>
        </div>
      </div>

      {/* Mode selection */}
      {!mode && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {MODES.map((m) => {
            const Icon = m.icon;
            const miroLocked = m.key === "miro" && !isMiroFeatureEnabled();
            return (
              <button
                key={m.key}
                type="button"
                disabled={miroLocked}
                onClick={() => {
                  if (miroLocked) return;
                  setMode(m.key);
                }}
                className={`group relative flex flex-col items-start gap-3 rounded-xl border p-5 text-left transition-all duration-200 ${m.accent} ${
                  miroLocked ? "opacity-60 cursor-not-allowed" : ""
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <div className={`rounded-lg p-2 ${m.iconBg} ${m.iconColor}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  {m.key === "miro" ? (
                    <MiroBetaBadge />
                  ) : (
                    <span
                      className={`text-[10px] font-semibold uppercase tracking-wider border rounded px-1.5 py-0.5 ${m.badgeClass}`}
                    >
                      {m.badge}
                    </span>
                  )}
                </div>
                <div>
                  <p className="font-semibold text-foursys-text text-sm flex items-center gap-2">
                    {m.title}
                  </p>
                  <p className="text-xs text-foursys-text-muted mt-1 leading-relaxed">
                    {m.description}
                  </p>
                  {miroLocked && (
                    <p className="text-xs text-foursys-warning mt-2 leading-relaxed">
                      {MIRO_FEATURE_DISABLED_MESSAGE}
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Form when mode is selected */}
      {mode && (
        <div className="space-y-4">
          {/* Mode header */}
          <div
            className={`flex items-center gap-2 rounded-lg border px-4 py-3 ${
              mode === "import"
                ? "border-foursys-info/40 bg-foursys-info/10"
                : mode === "doc"
                  ? "border-foursys-accent/40 bg-foursys-accent/10"
                  : "border-white/10 bg-foursys-surface/40"
            }`}
          >
            {selectedMode && (
              <>
                <div
                  className={`rounded-lg p-1.5 ${selectedMode.iconBg} ${selectedMode.iconColor}`}
                >
                  <selectedMode.icon className="h-4 w-4" />
                </div>
                <div>
                  <p className="font-semibold text-foursys-text flex items-center gap-2">
                    {selectedMode.title}
                    {mode === "miro" && <MiroBetaBadge />}
                  </p>
                  {mode === "import" && (
                    <p className="text-xs text-foursys-info mt-0.5">
                      Reprodução fiel do fluxograma — sem inferência semântica
                    </p>
                  )}
                  {mode === "doc" && (
                    <p className="text-xs text-foursys-accent mt-0.5">
                      Análise semântica de SOPs e manuais — preenche Q11–Q20
                    </p>
                  )}
                </div>
              </>
            )}
            <Button
              variant="ghost"
              size="sm"
              className="ml-auto text-foursys-text-muted"
              onClick={() => setMode(null)}
            >
              Mudar opção
            </Button>
          </div>

          <Card
            className={
              mode === "import"
                ? "border-foursys-info/30"
                : mode === "doc"
                  ? "border-foursys-accent/30"
                  : undefined
            }
          >
            <CardHeader>
              <CardTitle className="text-sm">Dados do processo</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="name">
                  Nome do processo {mode === "doc" && form.files.length > 0 ? "(opcional)" : "*"}
                </Label>
                <Input
                  id="name"
                  placeholder={
                    mode === "doc"
                      ? "Será sugerido pela IA a partir dos documentos"
                      : "Ex: Onboarding de Colaboradores, Fechamento Contábil..."
                  }
                  value={form.name}
                  onChange={(e) => updateForm({ name: (e.target as HTMLInputElement).value })}
                />
              </div>

              {campaigns.length > 0 && (
                <div className="space-y-1.5">
                  <Label htmlFor="area">Área (opcional)</Label>
                  <ThemedSelect
                    id="area"
                    value={form.campaignId}
                    onValueChange={(campaignId) => updateForm({ campaignId })}
                    options={[
                      { value: "", label: "Sem área definida" },
                      ...campaigns.map((c) => ({ value: c.id, label: c.name })),
                    ]}
                  />
                </div>
              )}

              {/* Doc: multi-file upload */}
              {mode === "doc" && (
                <div className="space-y-3">
                  <Label>Documentos (PDF, DOCX, TXT, VTT)</Label>
                  <label className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-foursys-accent/40 bg-foursys-accent/5 p-6 cursor-pointer hover:bg-foursys-accent/10 transition-colors">
                    <FileUp className="h-8 w-8 text-foursys-text-dim" />
                    <span className="text-sm text-foursys-text-muted">
                      Clique ou arraste um ou mais arquivos
                    </span>
                    <input
                      type="file"
                      className="sr-only"
                      accept={DOC_ACCEPT}
                      multiple
                      onChange={(e) => {
                        const selected = Array.from(
                          (e.target as HTMLInputElement).files ?? []
                        ).filter(isSemanticDocFile);
                        if (selected.length > 0) {
                          updateForm({ files: [...form.files, ...selected] });
                        }
                        e.target.value = "";
                      }}
                    />
                  </label>
                  {form.files.length > 0 && (
                    <ul className="space-y-2">
                      {form.files.map((file, idx) => (
                        <li
                          key={`${file.name}-${idx}`}
                          className="flex items-center justify-between rounded-md border border-white/10 px-3 py-2"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <FileText className="h-4 w-4 shrink-0 text-foursys-text-dim" />
                            <span className="text-sm truncate">{file.name}</span>
                            <span className="text-xs text-foursys-text-dim shrink-0">
                              {(file.size / 1024).toFixed(0)} KB
                            </span>
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            onClick={() =>
                              updateForm({
                                files: form.files.filter((_, i) => i !== idx),
                              })
                            }
                          >
                            <X className="h-3.5 w-3.5" />
                          </Button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="text-xs text-foursys-text-dim">
                    A IA extrai informações operacionais (Q11–Q20) de cada documento.
                    O nome do processo será sugerido automaticamente se deixado em branco.
                  </p>
                </div>
              )}

              {/* Import: file upload */}
              {mode === "import" && (
                <div className="space-y-1.5">
                  <Label>Arquivo do fluxo (PDF, PNG, SVG)</Label>
                  <label className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-foursys-info/40 bg-foursys-info/5 p-6 cursor-pointer hover:bg-foursys-info/10 transition-colors">
                    <FileUp className="h-8 w-8 text-foursys-text-dim" />
                    <span className="text-sm text-foursys-text-muted">
                      {form.file ? form.file.name : "Clique ou arraste o arquivo aqui"}
                    </span>
                    <input
                      type="file"
                      className="sr-only"
                      accept=".pdf,.png,.svg,.jpg,.jpeg"
                      onChange={(e) => {
                        const file = (e.target as HTMLInputElement).files?.[0];
                        if (file) updateForm({ file });
                      }}
                    />
                  </label>
                  <p className="text-xs text-foursys-text-dim">
                    A IA reproduzirá o fluxo fielmente, sem inferências adicionais.
                  </p>
                </div>
              )}

              {/* Miro: apenas mensagem explicativa, picker abre no destino */}
              {mode === "miro" && (
                <div className="rounded-lg border border-foursys-warning/20 bg-foursys-warning/5 p-4 space-y-2">
                  <div className="flex items-center gap-2 text-sm font-medium text-foursys-text">
                    <Layers className="h-4 w-4 text-foursys-warning" />
                    Importação do Miro
                    <MiroBetaBadge />
                  </div>
                  {!isMiroFeatureEnabled() ? (
                    <p className="text-xs text-foursys-warning leading-relaxed">
                      {MIRO_FEATURE_DISABLED_MESSAGE}
                    </p>
                  ) : (
                    <>
                      <p className="text-xs text-foursys-text-muted leading-relaxed">
                        Ao continuar, criamos o processo vazio e abrimos o seletor
                        de board e frame do Miro. Se ainda não tiver autorizado, o
                        fluxo OAuth roda automaticamente.
                      </p>
                      <p className="text-[11px] text-foursys-text-dim">
                        Requer que o admin do projeto tenha configurado as
                        variáveis <code>MIRO_CLIENT_ID</code> /
                        <code> MIRO_CLIENT_SECRET</code>.
                      </p>
                    </>
                  )}
                </div>
              )}

              {/* AI: description field */}
              {mode === "ai" && (
                <div className="space-y-1.5">
                  <Label htmlFor="description">
                    Descreva o processo *
                  </Label>
                  <Textarea
                    id="description"
                    placeholder="Descreva as etapas do processo, quem realiza cada atividade, quais sistemas são usados e qual o resultado final..."
                    rows={5}
                    value={form.description}
                    onChange={(e) => updateForm({ description: (e.target as HTMLTextAreaElement).value })}
                  />
                  <p className="text-xs text-foursys-text-dim">
                    Quanto mais detalhes, melhor o fluxo gerado. Você pode colar uma transcrição de reunião.
                  </p>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive"
                >
                  {error}
                  {errorDetails.length > 0 && (
                    <ul className="list-disc pl-5 mt-2 space-y-1">
                      {errorDetails.map((d, idx) => (
                        <li key={`${idx}-${d.nodeId ?? ""}`} className="text-xs">
                          {d.message}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setMode(null)}>
                  Voltar
                </Button>
                <Button
                  onClick={handleCreate}
                  disabled={
                    loading ||
                    (mode !== "doc" && !form.name.trim()) ||
                    (mode === "doc" && form.files.length === 0) ||
                    (mode === "ai" && !form.description.trim()) ||
                    (mode === "miro" && !isMiroFeatureEnabled())
                  }
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : selectedMode ? (
                    <selectedMode.icon className="h-4 w-4 mr-2" />
                  ) : null}
                  {mode === "import"
                    ? "Importar fluxo"
                    : mode === "manual"
                      ? "Abrir editor"
                      : mode === "miro"
                        ? "Continuar para o Miro"
                        : mode === "doc"
                          ? `Criar com ${form.files.length} documento${form.files.length !== 1 ? "s" : ""}`
                          : "Gerar com IA"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
