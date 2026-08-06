"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  createCatalogArea,
  deleteCatalogArea,
  getCatalogAreas,
  updateCatalogArea,
} from "@/lib/supabase-queries";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Loader2, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { CatalogArea } from "@/types";

type DialogMode = "create" | "edit" | null;

export function CatalogAreasTab() {
  const [areas, setAreas] = useState<CatalogArea[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [responsibleFilter, setResponsibleFilter] = useState("");
  const [dialogMode, setDialogMode] = useState<DialogMode>(null);
  const [editTarget, setEditTarget] = useState<CatalogArea | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CatalogArea | null>(null);
  const [formName, setFormName] = useState("");
  const [formCode, setFormCode] = useState("");
  const [formColor, setFormColor] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadAreas = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getCatalogAreas();
      setAreas(data);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao carregar áreas");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAreas();
  }, [loadAreas]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return areas;
    return areas.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        (a.code ?? "").toLowerCase().includes(q)
    );
  }, [areas, search]);

  function openCreate() {
    setEditTarget(null);
    setFormName("");
    setFormCode("");
    setFormColor("");
    setFormError(null);
    setDialogMode("create");
  }

  function openEdit(area: CatalogArea) {
    setEditTarget(area);
    setFormName(area.name);
    setFormCode(area.code ?? "");
    setFormColor(area.color ?? "");
    setFormError(null);
    setDialogMode("edit");
  }

  async function handleSave() {
    const name = formName.trim();
    if (!name) {
      setFormError("Nome é obrigatório");
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      if (dialogMode === "create") {
        await createCatalogArea({
          name,
          code: formCode.trim() || null,
          color: formColor.trim() || null,
        });
        toast.success("Área criada");
      } else if (editTarget) {
        await updateCatalogArea(editTarget.id, {
          name,
          code: formCode.trim() || null,
          color: formColor.trim() || null,
        });
        toast.success("Área atualizada");
      }
      setDialogMode(null);
      await loadAreas();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Erro ao salvar";
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteCatalogArea(deleteTarget.id);
      toast.success("Área excluída");
      setDeleteTarget(null);
      await loadAreas();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao excluir");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-foursys-text-dim" />
            <Input
              placeholder="Buscar por nome ou código..."
              value={search}
              onChange={(e) =>
                setSearch((e.target as HTMLInputElement).value)
              }
              className="pl-9"
            />
          </div>
          <select
            value={responsibleFilter}
            onChange={(e) => setResponsibleFilter(e.target.value)}
            className="h-9 rounded-md border border-white/10 bg-foursys-surface px-3 text-sm text-foursys-text-muted"
            disabled
            title="Disponível após cadastro de responsáveis"
          >
            <option value="">Responsável (em breve)</option>
          </select>
        </div>
        <Button variant="accent" onClick={openCreate}>
          <Plus className="h-4 w-4 mr-1" />
          Nova área
        </Button>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-foursys-accent" />
        </div>
      ) : filtered.length === 0 ? (
        <p className="text-sm text-foursys-text-muted py-8 text-center">
          {search ? "Nenhuma área encontrada." : "Nenhuma área cadastrada."}
        </p>
      ) : (
        <div className="rounded-lg border border-white/5 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/5 bg-white/[0.02]">
                <th className="text-left font-medium p-3">Nome</th>
                <th className="text-left font-medium p-3">Código</th>
                <th className="text-left font-medium p-3">Cor</th>
                <th className="text-right font-medium p-3"># processos</th>
                <th className="w-[100px] p-3" />
              </tr>
            </thead>
            <tbody>
              {filtered.map((area) => (
                <tr
                  key={area.id}
                  className="border-b border-white/5 last:border-0 hover:bg-white/[0.02]"
                >
                  <td className="p-3 font-medium">{area.name}</td>
                  <td className="p-3 text-foursys-text-muted">
                    {area.code ?? "—"}
                  </td>
                  <td className="p-3">
                    {area.color ? (
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="h-4 w-4 rounded border border-white/10"
                          style={{ backgroundColor: area.color }}
                        />
                        <span className="text-xs text-foursys-text-muted">
                          {area.color}
                        </span>
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="p-3 text-right tabular-nums">
                    {area.process_count ?? 0}
                  </td>
                  <td className="p-3">
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => openEdit(area)}
                        title="Editar"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => setDeleteTarget(area)}
                        title="Excluir"
                      >
                        <Trash2 className="h-4 w-4 text-foursys-danger" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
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
              {dialogMode === "create" ? "Nova área" : "Editar área"}
            </DialogTitle>
            <DialogDescription>
              Áreas do catálogo organizacional (normalizadas por organização).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Nome *</Label>
              <Input
                value={formName}
                onChange={(e) =>
                  setFormName((e.target as HTMLInputElement).value)
                }
                placeholder="Ex: Financeiro, RH"
              />
            </div>
            <div className="space-y-2">
              <Label>Código</Label>
              <Input
                value={formCode}
                onChange={(e) =>
                  setFormCode((e.target as HTMLInputElement).value)
                }
                placeholder="Opcional"
              />
            </div>
            <div className="space-y-2">
              <Label>Cor</Label>
              <Input
                value={formColor}
                onChange={(e) =>
                  setFormColor((e.target as HTMLInputElement).value)
                }
                placeholder="#3B82F6 ou nome CSS"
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
            <DialogTitle>Excluir área</DialogTitle>
            <DialogDescription>
              Tem certeza que deseja excluir{" "}
              <strong>{deleteTarget?.name}</strong>?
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
