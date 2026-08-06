"use client";

import { useEffect, useState } from "react";
import {
  getCampaigns,
  getProcessesByCampaign,
  createCampaign,
  updateCampaign,
  deleteCampaign,
  getChatMessageCounts,
} from "@/lib/supabase-queries";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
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
  Pencil,
  Trash2,
  ChevronRight,
  Building2,
  FileText,
  Zap,
  CheckCircle2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import type { Campaign, Process, ProcessScore } from "@/types";

interface ProcessStageCount {
  docs: number;
  quick: number;
  deep: number;
  complete: number;
}

interface AreaWithStats extends Campaign {
  processCount: number;
  stages: ProcessStageCount;
  avgPA: number | null;
  totalROI: number | null;
}

function computeStages(
  processes: (Process & { scores: ProcessScore | null })[],
  chatCounts: Record<string, number>
): ProcessStageCount {
  const stages: ProcessStageCount = { docs: 0, quick: 0, deep: 0, complete: 0 };
  for (const p of processes) {
    if (p.status === "completed") {
      stages.complete++;
    } else if ((chatCounts[p.id] || 0) > 0) {
      stages.quick++;
    } else {
      stages.docs++;
    }
  }
  return stages;
}

type DialogMode = "create" | "edit" | null;

export default function AreasPage() {
  const router = useRouter();
  const [areas, setAreas] = useState<AreaWithStats[]>([]);
  const [loading, setLoading] = useState(true);

  const [dialogMode, setDialogMode] = useState<DialogMode>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formName, setFormName] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<AreaWithStats | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    loadAreas();
  }, []);

  async function loadAreas() {
    try {
      const data = await getCampaigns();
      let chatCounts: Record<string, number> = {};
      try {
        chatCounts = await getChatMessageCounts();
      } catch {
        // ignore
      }
      const withStats: AreaWithStats[] = await Promise.all(
        data.map(async (c) => {
          let processes: (Process & { scores: ProcessScore | null })[] = [];
          try {
            processes = await getProcessesByCampaign(c.id);
          } catch {
            // ignore
          }
          const stages = computeStages(processes, chatCounts);
          const scored = processes.filter((p) => p.scores?.automation_potential);
          const avgPA =
            scored.length > 0
              ? scored.reduce(
                  (sum, p) => sum + (p.scores?.automation_potential || 0),
                  0
                ) / scored.length
              : null;
          const totalROI = scored.reduce(
            (sum, p) => sum + (p.scores?.roi_annual || 0),
            0
          );
          return {
            ...c,
            processCount: processes.length,
            stages,
            avgPA,
            totalROI: totalROI > 0 ? totalROI : null,
          };
        })
      );
      setAreas(withStats);
    } catch {
      // handle silently
    } finally {
      setLoading(false);
    }
  }

  function openCreate() {
    setFormName("");
    setFormDescription("");
    setFormError(null);
    setEditingId(null);
    setDialogMode("create");
  }

  function openEdit(area: AreaWithStats, e: React.MouseEvent) {
    e.stopPropagation();
    setFormName(area.name);
    setFormDescription(area.description || "");
    setFormError(null);
    setEditingId(area.id);
    setDialogMode("edit");
  }

  function openDelete(area: AreaWithStats, e: React.MouseEvent) {
    e.stopPropagation();
    setDeleteTarget(area);
  }

  async function handleSave() {
    if (!formName.trim()) {
      setFormError("Nome da área é obrigatório.");
      return;
    }

    setSaving(true);
    setFormError(null);

    try {
      if (dialogMode === "create") {
        const created = await createCampaign({
          name: formName,
          area: formName,
          description: formDescription,
        });
        setDialogMode(null);
        router.push(`/areas/${created.id}`);
        return;
      } else if (dialogMode === "edit" && editingId) {
        await updateCampaign(editingId, {
          name: formName,
          area: formName,
          description: formDescription,
        });
      }
      setDialogMode(null);
      await loadAreas();
    } catch (err) {
      const msg =
        err && typeof err === "object" && "message" in err
          ? (err as { message: string }).message
          : String(err);
      setFormError(msg);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteCampaign(deleteTarget.id);
      setDeleteTarget(null);
      await loadAreas();
    } catch {
      // silently handle
    } finally {
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-6 w-6 animate-spin text-foursys-text-muted" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight gradient-text">
            Áreas
          </h1>
          <p className="text-sm text-foursys-text-muted mt-1">
            Selecione uma área para gerenciar seus processos
          </p>
        </div>
        <Button variant="accent" onClick={openCreate}>
          <Plus className="h-4 w-4 mr-1" />
          Nova Área
        </Button>
      </div>

      {areas.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center space-y-4">
            <Building2 className="h-12 w-12 mx-auto text-foursys-text-dim" />
            <div>
              <p className="font-medium text-foursys-text">
                Nenhuma área criada ainda
              </p>
              <p className="text-sm text-foursys-text-muted mt-1">
                Comece criando uma área para agrupar e analisar seus processos.
              </p>
            </div>
            <Button variant="accent" onClick={openCreate}>
              <Plus className="h-4 w-4 mr-1" />
              Criar Primeira Área
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {areas.map((area) => (
            <Card
              key={area.id}
              className="cursor-pointer transition-all hover:-translate-y-0.5 hover:shadow-[0_12px_32px_rgba(0,0,0,0.35)] hover:ring-foursys-primary/30 group"
              onClick={() => router.push(`/areas/${area.id}`)}
            >
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="min-w-0 flex-1">
                    <CardTitle className="text-base truncate group-hover:text-foursys-accent transition-colors">
                      {area.name}
                    </CardTitle>
                    {area.description && (
                      <CardDescription className="mt-1 line-clamp-2 text-foursys-text-muted">
                        {area.description}
                      </CardDescription>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0 ml-2">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={(e) => openEdit(area, e)}
                      title="Editar"
                      className="text-foursys-text-muted hover:text-foursys-text hover:bg-white/5"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={(e) => openDelete(area, e)}
                      title="Excluir"
                      className="text-foursys-text-muted hover:text-foursys-danger hover:bg-foursys-danger/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {area.processCount === 0 ? (
                  <p className="text-xs text-foursys-text-dim italic">
                    Nenhum processo adicionado
                  </p>
                ) : (
                  <>
                    <div className="flex items-center gap-3 text-xs">
                      <StageIndicator
                        icon={<FileText className="h-3 w-3" />}
                        count={area.stages.docs}
                        label="Docs"
                        color="text-foursys-warning"
                      />
                      <StageIndicator
                        icon={<Zap className="h-3 w-3" />}
                        count={area.stages.quick}
                        label="Em entrevista"
                        color="text-foursys-info"
                      />
                      <StageIndicator
                        icon={<CheckCircle2 className="h-3 w-3" />}
                        count={area.stages.complete}
                        label="Completo"
                        color="text-foursys-success"
                      />
                    </div>

                    <div className="h-1.5 rounded-full bg-white/5 overflow-hidden flex">
                      {area.stages.complete > 0 && (
                        <div
                          className="bg-foursys-success transition-all"
                          style={{
                            width: `${(area.stages.complete / area.processCount) * 100}%`,
                          }}
                        />
                      )}
                      {area.stages.quick > 0 && (
                        <div
                          className="bg-foursys-info transition-all"
                          style={{
                            width: `${(area.stages.quick / area.processCount) * 100}%`,
                          }}
                        />
                      )}
                      {area.stages.docs > 0 && (
                        <div
                          className="bg-foursys-warning transition-all"
                          style={{
                            width: `${(area.stages.docs / area.processCount) * 100}%`,
                          }}
                        />
                      )}
                    </div>

                    <div className="flex items-center justify-between text-xs text-foursys-text-muted">
                      <span>
                        {area.processCount} processo
                        {area.processCount !== 1 ? "s" : ""}
                      </span>
                      <div className="flex items-center gap-3">
                        {area.avgPA !== null && (
                          <span
                            title="Potencial de Automação médio"
                            className="tabular-nums"
                          >
                            PA {area.avgPA.toFixed(1)}
                          </span>
                        )}
                        {area.totalROI !== null && (
                          <span
                            title="ROI anual total estimado"
                            className="tabular-nums text-foursys-accent"
                          >
                            ROI R${" "}
                            {area.totalROI >= 1000
                              ? `${(area.totalROI / 1000).toFixed(0)}K`
                              : area.totalROI.toFixed(0)}
                          </span>
                        )}
                      </div>
                    </div>
                  </>
                )}

                <div className="flex items-center justify-end">
                  <ChevronRight className="h-4 w-4 text-foursys-text-dim group-hover:text-foursys-accent transition-colors" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog
        open={dialogMode !== null}
        onOpenChange={(open) => {
          if (!open) setDialogMode(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {dialogMode === "create" ? "Nova Área" : "Editar Área"}
            </DialogTitle>
            <DialogDescription>
              {dialogMode === "create"
                ? "Crie uma nova área para agrupar processos de um departamento"
                : "Atualize os dados da área"}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Nome da Área *</Label>
              <Input
                placeholder="Ex: Operações, Financeiro, RH"
                value={formName}
                onChange={(e) =>
                  setFormName((e.target as HTMLInputElement).value)
                }
              />
            </div>
            <div className="space-y-2">
              <Label>Descrição</Label>
              <Input
                placeholder="Descrição breve (opcional)"
                value={formDescription}
                onChange={(e) =>
                  setFormDescription((e.target as HTMLInputElement).value)
                }
              />
            </div>
            {formError && (
              <div className="rounded-md border border-foursys-danger/30 bg-foursys-danger/10 px-3 py-2 text-sm text-foursys-danger">
                {formError}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDialogMode(null)}
              disabled={saving}
            >
              Cancelar
            </Button>
            <Button variant="accent" onClick={handleSave} disabled={saving}>
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : dialogMode === "create" ? (
                "Criar"
              ) : (
                "Salvar"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Excluir Área</DialogTitle>
            <DialogDescription>
              Tem certeza que deseja excluir a área{" "}
              <strong>{deleteTarget?.name}</strong>?
              {deleteTarget && deleteTarget.processCount > 0 && (
                <span className="block mt-2 text-foursys-danger">
                  Atenção: esta área possui {deleteTarget.processCount} processo
                  {deleteTarget.processCount !== 1 ? "s" : ""} vinculado
                  {deleteTarget.processCount !== 1 ? "s" : ""}. Todos serão
                  excluídos permanentemente.
                </span>
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteTarget(null)}
              disabled={deleting}
            >
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={deleting}
            >
              {deleting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                "Excluir"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StageIndicator({
  icon,
  count,
  label,
  color,
}: {
  icon: React.ReactNode;
  count: number;
  label: string;
  color: string;
}) {
  if (count === 0) return null;
  return (
    <span className={`flex items-center gap-1 ${color}`} title={`${count} ${label}`}>
      {icon}
      <span>{count}</span>
    </span>
  );
}
