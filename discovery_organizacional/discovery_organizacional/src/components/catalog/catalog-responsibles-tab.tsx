"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  createCatalogResponsible,
  deleteCatalogResponsible,
  getCatalogAreas,
  getCatalogResponsibles,
  updateCatalogResponsible,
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

type ResponsibleRow = {
  id: string;
  organization_id: string;
  name: string;
  email: string | null;
  area_id: string | null;
  created_at: string;
  updated_at: string;
  area_name?: string | null;
  area_color?: string | null;
};

type DialogMode = "create" | "edit" | null;

export function CatalogResponsiblesTab() {
  const [items, setItems] = useState<ResponsibleRow[]>([]);
  const [areas, setAreas] = useState<CatalogArea[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [areaFilter, setAreaFilter] = useState("");
  const [dialogMode, setDialogMode] = useState<DialogMode>(null);
  const [editTarget, setEditTarget] = useState<ResponsibleRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ResponsibleRow | null>(null);
  const [formName, setFormName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formAreaId, setFormAreaId] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [respData, areaData] = await Promise.all([
        getCatalogResponsibles(areaFilter || undefined),
        getCatalogAreas(),
      ]);
      setItems(respData);
      setAreas(areaData);
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : "Erro ao carregar responsáveis"
      );
    } finally {
      setLoading(false);
    }
  }, [areaFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        (r.email ?? "").toLowerCase().includes(q)
    );
  }, [items, search]);

  function openCreate() {
    setEditTarget(null);
    setFormName("");
    setFormEmail("");
    setFormAreaId("");
    setFormError(null);
    setDialogMode("create");
  }

  function openEdit(row: ResponsibleRow) {
    setEditTarget(row);
    setFormName(row.name);
    setFormEmail(row.email ?? "");
    setFormAreaId(row.area_id ?? "");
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
      const payload = {
        name,
        email: formEmail.trim() || null,
        area_id: formAreaId || null,
      };
      if (dialogMode === "create") {
        await createCatalogResponsible(payload);
        toast.success("Responsável criado");
      } else if (editTarget) {
        await updateCatalogResponsible(editTarget.id, payload);
        toast.success("Responsável atualizado");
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
      await deleteCatalogResponsible(deleteTarget.id);
      toast.success("Responsável excluído");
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
              placeholder="Buscar por nome ou e-mail..."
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
            className="h-9 rounded-md border border-white/10 bg-foursys-surface px-3 text-sm"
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
          Novo responsável
        </Button>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-foursys-accent" />
        </div>
      ) : filtered.length === 0 ? (
        <p className="text-sm text-foursys-text-muted py-8 text-center">
          {search || areaFilter
            ? "Nenhum responsável encontrado."
            : "Nenhum responsável cadastrado."}
        </p>
      ) : (
        <div className="rounded-lg border border-white/5 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/5 bg-white/[0.02]">
                <th className="text-left font-medium p-3">Nome</th>
                <th className="text-left font-medium p-3">E-mail</th>
                <th className="text-left font-medium p-3">Área</th>
                <th className="w-[100px] p-3" />
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => (
                <tr
                  key={row.id}
                  className="border-b border-white/5 last:border-0 hover:bg-white/[0.02]"
                >
                  <td className="p-3 font-medium">{row.name}</td>
                  <td className="p-3 text-foursys-text-muted">
                    {row.email ?? "—"}
                  </td>
                  <td className="p-3">
                    {row.area_name ? (
                      <span
                        className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs border border-white/10"
                        style={
                          row.area_color
                            ? { borderColor: row.area_color, color: row.area_color }
                            : undefined
                        }
                      >
                        {row.area_name}
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="p-3">
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => openEdit(row)}
                        title="Editar"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => setDeleteTarget(row)}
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
              {dialogMode === "create"
                ? "Novo responsável"
                : "Editar responsável"}
            </DialogTitle>
            <DialogDescription>
              Pessoas de referência vinculadas opcionalmente a uma área.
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
              />
            </div>
            <div className="space-y-2">
              <Label>E-mail</Label>
              <Input
                type="email"
                value={formEmail}
                onChange={(e) =>
                  setFormEmail((e.target as HTMLInputElement).value)
                }
                placeholder="Opcional"
              />
            </div>
            <div className="space-y-2">
              <Label>Área</Label>
              <select
                value={formAreaId}
                onChange={(e) => setFormAreaId(e.target.value)}
                className="h-9 w-full rounded-md border border-white/10 bg-foursys-surface px-3 text-sm"
              >
                <option value="">Nenhuma</option>
                {areas.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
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
            <DialogTitle>Excluir responsável</DialogTitle>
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
