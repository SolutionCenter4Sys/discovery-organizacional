"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  createCatalogSystem,
  deleteCatalogSystem,
  getCatalogAreas,
  getCatalogSystems,
  updateCatalogSystem,
} from "@/lib/supabase-queries";
import { resolveCatalogIcon } from "@/lib/catalog/lucide-icon-map";
import { LucideIconPicker } from "@/components/catalog/lucide-icon-picker";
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
import type { CatalogArea, CatalogSystem } from "@/types";

type DialogMode = "create" | "edit" | null;

export function CatalogSystemsTab() {
  const [systems, setSystems] = useState<CatalogSystem[]>([]);
  const [areas, setAreas] = useState<CatalogArea[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [areaFilter, setAreaFilter] = useState("");
  const [dialogMode, setDialogMode] = useState<DialogMode>(null);
  const [editTarget, setEditTarget] = useState<CatalogSystem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CatalogSystem | null>(null);
  const [formName, setFormName] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formIconKey, setFormIconKey] = useState("Database");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [sysData, areaData] = await Promise.all([
        getCatalogSystems(),
        getCatalogAreas(),
      ]);
      setSystems(sysData);
      setAreas(areaData);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao carregar sistemas");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return systems.filter((s) => {
      if (q && !s.name.toLowerCase().includes(q)) return false;
      // area filter placeholder — full linkage in plan 05
      if (areaFilter) return true;
      return true;
    });
  }, [systems, search, areaFilter]);

  function openCreate() {
    setEditTarget(null);
    setFormName("");
    setFormDescription("");
    setFormIconKey("Database");
    setFormError(null);
    setDialogMode("create");
  }

  function openEdit(system: CatalogSystem) {
    setEditTarget(system);
    setFormName(system.name);
    setFormDescription(system.description);
    setFormIconKey(system.icon_key);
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
        await createCatalogSystem({
          name,
          description: formDescription.trim(),
          icon_key: formIconKey,
        });
        toast.success("Sistema criado");
      } else if (editTarget) {
        await updateCatalogSystem(editTarget.id, {
          name,
          description: formDescription.trim(),
          icon_key: formIconKey,
        });
        toast.success("Sistema atualizado");
      }
      setDialogMode(null);
      await loadData();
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
      await deleteCatalogSystem(deleteTarget.id);
      toast.success("Sistema excluído");
      setDeleteTarget(null);
      await loadData();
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
              placeholder="Buscar sistema..."
              value={search}
              onChange={(e) =>
                setSearch((e.target as HTMLInputElement).value)
              }
              className="pl-9"
            />
          </div>
          <select
            value={areaFilter}
            onChange={(e) => setAreaFilter(e.target.value)}
            className="h-9 rounded-md border border-white/10 bg-foursys-surface px-3 text-sm text-foursys-text-muted"
          >
            <option value="">Todas as áreas</option>
            {areas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </div>
        <Button variant="accent" onClick={openCreate}>
          <Plus className="h-4 w-4 mr-1" />
          Novo sistema
        </Button>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-foursys-accent" />
        </div>
      ) : filtered.length === 0 ? (
        <p className="text-sm text-foursys-text-muted py-8 text-center">
          {search ? "Nenhum sistema encontrado." : "Nenhum sistema cadastrado."}
        </p>
      ) : (
        <div className="rounded-lg border border-white/5 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/5 bg-white/[0.02]">
                <th className="text-left font-medium p-3 w-12" />
                <th className="text-left font-medium p-3">Nome</th>
                <th className="text-left font-medium p-3">Descrição</th>
                <th className="w-[100px] p-3" />
              </tr>
            </thead>
            <tbody>
              {filtered.map((system) => {
                const Icon = resolveCatalogIcon(system.icon_key);
                return (
                  <tr
                    key={system.id}
                    className="border-b border-white/5 last:border-0 hover:bg-white/[0.02]"
                  >
                    <td className="p-3">
                      <Icon className="h-5 w-5 text-foursys-accent" />
                    </td>
                    <td className="p-3 font-medium">{system.name}</td>
                    <td className="p-3 text-foursys-text-muted">
                      {system.description || "—"}
                    </td>
                    <td className="p-3">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => openEdit(system)}
                          title="Editar"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => setDeleteTarget(system)}
                          title="Excluir"
                        >
                          <Trash2 className="h-4 w-4 text-foursys-danger" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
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
              {dialogMode === "create" ? "Novo sistema" : "Editar sistema"}
            </DialogTitle>
            <DialogDescription>
              Sistemas do catálogo com ícone Lucide (sem texto livre).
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
                placeholder="Ex: SAP, Salesforce"
              />
            </div>
            <div className="space-y-2">
              <Label>Descrição</Label>
              <Input
                value={formDescription}
                onChange={(e) =>
                  setFormDescription((e.target as HTMLInputElement).value)
                }
                placeholder="Opcional"
              />
            </div>
            <div className="space-y-2">
              <Label>Ícone</Label>
              <LucideIconPicker value={formIconKey} onChange={setFormIconKey} />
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
            <DialogTitle>Excluir sistema</DialogTitle>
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
