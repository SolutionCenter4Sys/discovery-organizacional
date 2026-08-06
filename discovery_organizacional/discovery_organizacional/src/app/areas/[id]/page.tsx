"use client";

import { useEffect, useState, useCallback } from "react";
import { use } from "react";
import {
  getCampaign,
  getProcessesByCampaign,
  updateCampaign,
  createProcessesBatch,
  getResponseCounts,
  getChatMessageCounts,
} from "@/lib/supabase-queries";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Plus,
  Loader2,
  ArrowLeft,
  Pencil,
  Check,
  FileText,
  Zap,
  Search,
  CheckCircle2,
  ChevronRight,
  List,
  TrendingUp,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AreaIntelligence } from "@/components/areas/area-intelligence";
import type { Campaign, Process, ProcessScore } from "@/types";

type CreateMode = "batch" | null;

interface ProcessWithMeta extends Process {
  scores: ProcessScore | null;
  responseCount: number;
  chatMessageCount: number;
}

function getProcessStage(p: ProcessWithMeta): {
  label: string;
  color: string;
  icon: React.ReactNode;
} {
  if (p.status === "completed") {
    return {
      label: "Completo",
      color: "text-foursys-success bg-foursys-success/10 border-foursys-success/30",
      icon: <CheckCircle2 className="h-3.5 w-3.5" />,
    };
  }
  if (p.chatMessageCount > 0) {
    return {
      label: "Em entrevista",
      color: "text-foursys-info bg-foursys-info/10 border-foursys-info/30",
      icon: <Zap className="h-3.5 w-3.5" />,
    };
  }
  if (p.responseCount > 0) {
    return {
      label: "Documentos",
      color: "text-foursys-warning bg-foursys-warning/10 border-foursys-warning/30",
      icon: <FileText className="h-3.5 w-3.5" />,
    };
  }
  return {
    label: "Novo",
    color: "text-foursys-text-muted bg-white/5 border-white/10",
    icon: <Plus className="h-3.5 w-3.5" />,
  };
}

function getConfidenceBadge(p: ProcessWithMeta): {
  label: string;
  className: string;
} | null {
  if (!p.scores?.automation_potential) return null;
  if (p.status === "completed") {
    return {
      label: "Final",
      className:
        "bg-foursys-success/15 text-foursys-success border-foursys-success/30",
    };
  }
  if (p.chatMessageCount > 0) {
    return {
      label: "Parcial",
      className:
        "bg-foursys-info/15 text-foursys-info border-foursys-info/30",
    };
  }
  return {
    label: "Preliminar",
    className:
      "bg-foursys-warning/15 text-foursys-warning border-foursys-warning/30",
  };
}

export default function AreaDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();

  const [area, setArea] = useState<Campaign | null>(null);
  const [processes, setProcesses] = useState<ProcessWithMeta[]>([]);
  const [loading, setLoading] = useState(true);

  const [editingName, setEditingName] = useState(false);
  const [nameValue, setNameValue] = useState("");
  const [descValue, setDescValue] = useState("");
  const [savingName, setSavingName] = useState(false);

  const [createMode, setCreateMode] = useState<CreateMode>(null);
  const [batchNames, setBatchNames] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [areaData, processesData] = await Promise.all([
        getCampaign(id),
        getProcessesByCampaign(id),
      ]);
      setArea(areaData);
      if (areaData) {
        setNameValue(areaData.name);
        setDescValue(areaData.description || "");
      }

      let responseCounts: Record<string, number> = {};
      let chatCounts: Record<string, number> = {};
      try {
        [responseCounts, chatCounts] = await Promise.all([
          getResponseCounts(),
          getChatMessageCounts(),
        ]);
      } catch {
        // ignore
      }
      const withMeta: ProcessWithMeta[] = processesData.map((p) => ({
        ...p,
        responseCount: responseCounts[p.id] || 0,
        chatMessageCount: chatCounts[p.id] || 0,
      }));
      setProcesses(withMeta);
    } catch {
      // handle silently
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleSaveName() {
    if (!nameValue.trim() || !area) return;
    setSavingName(true);
    try {
      await updateCampaign(area.id, {
        name: nameValue,
        area: nameValue,
        description: descValue,
      });
      setArea({ ...area, name: nameValue, area: nameValue, description: descValue });
      setEditingName(false);
    } catch {
      // ignore
    } finally {
      setSavingName(false);
    }
  }

  async function handleCreateBatch() {
    const names = batchNames
      .split("\n")
      .map((n) => n.trim())
      .filter(Boolean);
    if (names.length === 0) {
      setCreateError("Informe ao menos um nome de processo.");
      return;
    }
    setCreating(true);
    setCreateError(null);
    try {
      await createProcessesBatch(id, names);
      setCreateMode(null);
      setBatchNames("");
      await loadData();
    } catch (err) {
      const msg =
        err && typeof err === "object" && "message" in err
          ? (err as { message: string }).message
          : String(err);
      setCreateError(msg);
    } finally {
      setCreating(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!area) {
    return (
      <div className="p-6 text-center">
        <p className="text-muted-foreground">Área não encontrada.</p>
        <Link href="/campaigns">
          <Button variant="outline" className="mt-4">
            Voltar
          </Button>
        </Link>
      </div>
    );
  }

  const scored = processes.filter((p) => p.scores?.automation_potential);
  const avgPA =
    scored.length > 0
      ? scored.reduce((s, p) => s + (p.scores?.automation_potential || 0), 0) /
        scored.length
      : null;
  const totalROI = scored.reduce(
    (s, p) => s + (p.scores?.roi_annual || 0),
    0
  );

  const stageCounts = {
    novo: processes.filter(
      (p) =>
        p.status !== "completed" &&
        p.chatMessageCount === 0 &&
        p.responseCount === 0
    ).length,
    docs: processes.filter(
      (p) =>
        p.status !== "completed" &&
        p.chatMessageCount === 0 &&
        p.responseCount > 0
    ).length,
    quick: processes.filter(
      (p) => p.status !== "completed" && p.chatMessageCount > 0
    ).length,
    deep: 0,
    complete: processes.filter((p) => p.status === "completed").length,
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Link href="/campaigns">
              <Button variant="ghost" size="icon-sm">
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </Link>
            {editingName ? (
              <div className="flex items-center gap-2">
                <Input
                  value={nameValue}
                  onChange={(e) =>
                    setNameValue((e.target as HTMLInputElement).value)
                  }
                  className="h-8 text-lg font-bold w-64"
                />
                <Button
                  size="icon-sm"
                  onClick={handleSaveName}
                  disabled={savingName}
                >
                  {savingName ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Check className="h-3.5 w-3.5" />
                  )}
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => {
                    setEditingName(false);
                    setNameValue(area.name);
                    setDescValue(area.description || "");
                  }}
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>
            ) : (
              <h1
                className="text-3xl font-bold tracking-tight gradient-text cursor-pointer hover:opacity-80 transition-opacity"
                onClick={() => setEditingName(true)}
                title="Clique para editar"
              >
                {area.name}
                <Pencil className="inline h-4 w-4 ml-2 text-foursys-text-dim" />
              </h1>
            )}
          </div>
          {!editingName && area.description && (
            <p className="text-sm text-muted-foreground ml-9">
              {area.description}
            </p>
          )}
          {editingName && (
            <Input
              value={descValue}
              onChange={(e) =>
                setDescValue((e.target as HTMLInputElement).value)
              }
              placeholder="Descrição (opcional)"
              className="h-7 text-sm ml-9 w-80"
            />
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => { setCreateMode("batch"); setCreateError(null); setBatchNames(""); }}>
            <List className="h-4 w-4 mr-1" />
            Adicionar em Lote
          </Button>
          <Link href={`/processes/new?campaignId=${id}`}>
            <Button variant="accent">
              <Plus className="h-4 w-4 mr-1" />
              Novo Processo
            </Button>
          </Link>
        </div>
      </div>

      {/* Health summary */}
      {processes.length > 0 && (
        <div className="grid gap-3 grid-cols-2 md:grid-cols-4 lg:grid-cols-5">
          <MiniStat
            label="Total"
            value={processes.length}
            className="text-foreground"
          />
          <MiniStat
            label="Sem início"
            value={stageCounts.novo}
            className="text-muted-foreground"
          />
          <MiniStat
            label="Com documentos"
            value={stageCounts.docs}
            className="text-foursys-warning"
          />
          <MiniStat
            label="Em entrevista"
            value={stageCounts.quick}
            className="text-foursys-info"
          />
          <MiniStat
            label="Completos"
            value={stageCounts.complete}
            className="text-foursys-success"
          />
          {avgPA !== null && (
            <div className="rounded-lg border p-3 text-center">
              <p className="text-xs text-muted-foreground">PA Médio</p>
              <p className="text-lg font-semibold flex items-center justify-center gap-1">
                <TrendingUp className="h-4 w-4" />
                {avgPA.toFixed(1)}
              </p>
              {totalROI > 0 && (
                <p className="text-[10px] text-muted-foreground">
                  ROI R$ {totalROI >= 1000 ? `${(totalROI / 1000).toFixed(0)}K` : totalROI.toFixed(0)}/ano
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Process list */}
      {processes.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center space-y-4">
            <FileText className="h-12 w-12 mx-auto text-muted-foreground/40" />
            <div>
              <p className="font-medium">Nenhum processo nesta área ainda</p>
              <p className="text-sm text-muted-foreground mt-1">
                Comece adicionando seus processos para análise. Você pode criar
                um por vez ou adicionar vários de uma só vez.
              </p>
            </div>
            <div className="flex items-center justify-center gap-3">
              <Button variant="outline" onClick={() => { setCreateMode("batch"); setCreateError(null); setBatchNames(""); }}>
                <List className="h-4 w-4 mr-1" />
                Adicionar em Lote
              </Button>
              <Link href={`/processes/new?campaignId=${id}`}>
                <Button variant="accent">
                  <Plus className="h-4 w-4 mr-1" />
                  Novo Processo
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {processes.map((p) => {
            const stage = getProcessStage(p);
            const confidence = getConfidenceBadge(p);
            return (
              <Card
                key={p.id}
                className="cursor-pointer transition-shadow hover:shadow-md group"
                onClick={() => router.push(`/processes/${p.id}`)}
              >
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div
                        className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium shrink-0 ${stage.color}`}
                      >
                        {stage.icon}
                        {stage.label}
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium truncate group-hover:text-primary transition-colors">
                          {p.process_name || "Sem nome"}
                        </p>
                        {p.interviewee_name && (
                          <p className="text-xs text-muted-foreground truncate">
                            {p.interviewee_name}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 ml-3">
                      {p.scores?.automation_potential ? (
                        <div className="text-right">
                          <p className="text-sm font-semibold">
                            PA {p.scores.automation_potential.toFixed(1)}
                          </p>
                          {confidence && (
                            <Badge
                              variant="outline"
                              className={`text-[10px] px-1.5 py-0 ${confidence.className}`}
                            >
                              {confidence.label}
                            </Badge>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          Sem score
                        </span>
                      )}
                      {/* Mini stepper dots */}
                      <div className="flex items-center gap-1">
                        <StepDot
                          active={p.responseCount > 0}
                          color="bg-foursys-warning"
                          title="Documentos"
                        />
                        <StepDot
                          active={p.chatMessageCount > 0 || p.status === "completed"}
                          color="bg-foursys-info"
                          title="Quick Scan / Entrevista"
                        />
                        <StepDot
                          active={p.status === "completed"}
                          color="bg-foursys-primary"
                          title="Deep Discovery"
                        />
                        <StepDot
                          active={p.status === "completed"}
                          color="bg-foursys-success"
                          title="Completo"
                        />
                      </div>
                      <ChevronRight className="h-4 w-4 text-muted-foreground/40 group-hover:text-primary transition-colors" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Area Intelligence */}
      {processes.length >= 2 && (
        <div className="pt-4 border-t">
          <AreaIntelligence processes={processes} />
        </div>
      )}

      {/* Batch create dialog */}
      <Dialog
        open={createMode === "batch"}
        onOpenChange={(open) => {
          if (!open) setCreateMode(null);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Adicionar Processos em Lote</DialogTitle>
            <DialogDescription>
              Informe um nome de processo por linha. Todos serão criados na área{" "}
              <strong>{area.name}</strong>.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>
                Nomes dos Processos *{" "}
                <span className="text-muted-foreground font-normal">
                  (um por linha)
                </span>
              </Label>
              <textarea
                className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-none"
                rows={6}
                placeholder={"Contas a Pagar\nOnboarding de Cliente\nFaturamento\nGestão de Contratos"}
                value={batchNames}
                onChange={(e) => setBatchNames(e.target.value)}
              />
              {batchNames.trim() && (
                <p className="text-xs text-muted-foreground">
                  {batchNames.split("\n").filter((n) => n.trim()).length}{" "}
                  processo(s) serão criados
                </p>
              )}
            </div>
            {createError && (
              <div className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {createError}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setCreateMode(null)}
              disabled={creating}
            >
              Cancelar
            </Button>
            <Button onClick={handleCreateBatch} disabled={creating}>
              {creating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                `Criar ${batchNames.split("\n").filter((n) => n.trim()).length || 0} Processos`
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function MiniStat({
  label,
  value,
  className,
}: {
  label: string;
  value: number;
  className: string;
}) {
  return (
    <div className="rounded-lg border p-3 text-center">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`text-lg font-semibold ${className}`}>{value}</p>
    </div>
  );
}

function StepDot({
  active,
  color,
  title,
}: {
  active: boolean;
  color: string;
  title: string;
}) {
  return (
    <span
      className={`block h-2 w-2 rounded-full ${active ? color : "bg-muted"}`}
      title={title}
    />
  );
}
