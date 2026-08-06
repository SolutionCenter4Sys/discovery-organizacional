"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  createCatalogDeliverable,
  createCatalogService,
  deleteCatalogDeliverable,
  deleteCatalogService,
  getCatalogAreas,
  getCatalogDeliverables,
  getCatalogServices,
  getCatalogSystems,
  getProcesses,
  updateCatalogDeliverable,
  updateCatalogService,
} from "@/lib/supabase-queries";
import { isTokensModuleEnabled } from "@/lib/tokens/feature";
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
import type {
  CatalogArea,
  CatalogService,
  CatalogServiceComplexity,
  CatalogServiceDeliverable,
  CatalogSlaUnidade,
  CatalogSystem,
  Process,
  QualificationField,
  QualificationFieldType,
} from "@/types";
import { formatSla } from "@/lib/catalog/sla";

type DialogMode = "create" | "edit" | null;

type DraftDeliverable = {
  id?: string;
  nome: string;
  descricao: string;
  metrica: string;
  unidade: string;
  custo_tokens: string;
  sla_valor: string;
  sla_unidade: "" | CatalogSlaUnidade;
  sla_text: string;
  _delete?: boolean;
};

type DraftQualField = {
  id: string;
  type: QualificationFieldType;
  label: string;
  required: boolean;
  optionsText: string;
};

function splitLines(text: string): string[] {
  return text
    .split(/\r?\n|,/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function emptyQualField(): DraftQualField {
  return {
    id: crypto.randomUUID(),
    type: "text",
    label: "",
    required: true,
    optionsText: "",
  };
}

function toQualificationSchema(fields: DraftQualField[]): QualificationField[] {
  return fields
    .map((f) => {
      const label = f.label.trim();
      if (!label) return null;
      const field: QualificationField = {
        id: f.id || crypto.randomUUID(),
        type: f.type,
        label,
        required: f.required,
      };
      if (f.type === "select") {
        field.options = splitLines(f.optionsText);
      }
      return field;
    })
    .filter((f): f is QualificationField => f != null);
}

export function CatalogServicesTab() {
  const tokensOn = isTokensModuleEnabled();
  const [services, setServices] = useState<CatalogService[]>([]);
  const [areas, setAreas] = useState<CatalogArea[]>([]);
  const [systems, setSystems] = useState<CatalogSystem[]>([]);
  const [processes, setProcesses] = useState<Process[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [areaFilter, setAreaFilter] = useState("");
  const [tipoFilter, setTipoFilter] = useState("");
  const [complexidadeFilter, setComplexidadeFilter] = useState("");
  const [ativoFilter, setAtivoFilter] = useState("true");
  const [dialogMode, setDialogMode] = useState<DialogMode>(null);
  const [editTarget, setEditTarget] = useState<CatalogService | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CatalogService | null>(null);
  const [formNome, setFormNome] = useState("");
  const [formTipo, setFormTipo] = useState("");
  const [formAreaId, setFormAreaId] = useState("");
  const [formDescricao, setFormDescricao] = useState("");
  const [formEntregavel, setFormEntregavel] = useState("");
  const [formComplexidade, setFormComplexidade] =
    useState<CatalogServiceComplexity | "">("M");
  const [formAsGroup, setFormAsGroup] = useState(false);
  const [formParentId, setFormParentId] = useState("");
  const [formGatilhos, setFormGatilhos] = useState("");
  const [formQualFields, setFormQualFields] = useState<DraftQualField[]>([]);
  const [formCusto, setFormCusto] = useState("");
  const [formSlaValor, setFormSlaValor] = useState("");
  const [formSlaUnidade, setFormSlaUnidade] = useState<"" | CatalogSlaUnidade>(
    ""
  );
  const [formSlaText, setFormSlaText] = useState("");
  const [draftDeliverables, setDraftDeliverables] = useState<DraftDeliverable[]>(
    []
  );
  const [formSystemIds, setFormSystemIds] = useState<string[]>([]);
  const [formProcessIds, setFormProcessIds] = useState<string[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const filters = {
        area_id: areaFilter || undefined,
        tipo_servico: tipoFilter || undefined,
        complexidade: (complexidadeFilter || undefined) as
          | CatalogServiceComplexity
          | undefined,
        ativo:
          ativoFilter === "all"
            ? undefined
            : ativoFilter === "true",
        q: search.trim() || undefined,
      };
      const [svc, areaData, sysData, procData] = await Promise.all([
        getCatalogServices(filters),
        getCatalogAreas(),
        getCatalogSystems(),
        getProcesses(),
      ]);
      setServices(svc);
      setAreas(areaData);
      setSystems(sysData);
      setProcesses(procData);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao carregar serviços");
    } finally {
      setLoading(false);
    }
  }, [areaFilter, tipoFilter, complexidadeFilter, ativoFilter, search]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const tipoOptions = useMemo(() => {
    const set = new Set(services.map((s) => s.tipo_servico).filter(Boolean));
    return [...set].sort();
  }, [services]);

  function openCreate() {
    setEditTarget(null);
    setFormNome("");
    setFormTipo("");
    setFormAreaId(areas[0]?.id ?? "");
    setFormDescricao("");
    setFormEntregavel("");
    setFormComplexidade("M");
    setFormAsGroup(false);
    setFormParentId("");
    setFormGatilhos("");
    setFormQualFields([]);
    setFormCusto("");
    setFormSlaValor("");
    setFormSlaUnidade("");
    setFormSlaText("");
    setDraftDeliverables([
      {
        nome: "",
        descricao: "",
        metrica: "",
        unidade: "",
        custo_tokens: "",
        sla_valor: "",
        sla_unidade: "",
        sla_text: "",
      },
    ]);
    setFormSystemIds([]);
    setFormProcessIds([]);
    setFormError(null);
    setDialogMode("create");
  }

  async function openEdit(service: CatalogService) {
    setEditTarget(service);
    setFormNome(service.nome);
    setFormTipo(service.tipo_servico);
    setFormAreaId(service.area_id);
    setFormDescricao(service.descricao);
    setFormEntregavel(service.entregavel_valor ?? "");
    setFormComplexidade(service.complexidade ?? "");
    setFormAsGroup(!service.parent_service_id && service.complexidade == null);
    setFormParentId(service.parent_service_id ?? "");
    setFormGatilhos((service.frases_gatilho ?? []).join("\n"));
    const schema = service.qualification_schema ?? [];
    setFormQualFields(
      schema.length
        ? schema.map((f) => ({
            id: f.id,
            type: f.type,
            label: f.label,
            required: f.required,
            optionsText: (f.options ?? []).join("\n"),
          }))
        : (service.perguntas_qualificacao ?? []).map((label) => ({
            id: crypto.randomUUID(),
            type: "text" as const,
            label,
            required: true,
            optionsText: "",
          }))
    );
    setFormCusto(
      service.custo_tokens !== null && service.custo_tokens !== undefined
        ? String(service.custo_tokens)
        : ""
    );
    setFormSlaValor(
      service.sla_valor != null ? String(service.sla_valor) : ""
    );
    setFormSlaUnidade(service.sla_unidade ?? "");
    setFormSlaText(service.sla_text ?? "");
    setFormSystemIds(service.system_ids ?? []);
    setFormProcessIds(service.process_ids ?? []);
    setFormError(null);
    setDialogMode("edit");
    try {
      const rows = await getCatalogDeliverables(service.id);
      setDraftDeliverables(
        rows.length
          ? rows.map((d: CatalogServiceDeliverable) => ({
              id: d.id,
              nome: d.nome,
              descricao: d.descricao ?? "",
              metrica: d.metrica ?? "",
              unidade: d.unidade ?? "",
              custo_tokens:
                d.custo_tokens != null ? String(d.custo_tokens) : "",
              sla_valor: d.sla_valor != null ? String(d.sla_valor) : "",
              sla_unidade: d.sla_unidade ?? "",
              sla_text: d.sla_text ?? "",
            }))
          : [
              {
                nome: service.entregavel_valor ?? "",
                descricao: "",
                metrica: "",
                unidade: "",
                custo_tokens: "",
                sla_valor: "",
                sla_unidade: "",
                sla_text: "",
              },
            ]
      );
    } catch {
      setDraftDeliverables([]);
    }
  }

  function toggleId(
    list: string[],
    id: string,
    setter: (next: string[]) => void
  ) {
    setter(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  }

  async function handleSave() {
    if (!formNome.trim()) {
      setFormError("Nome é obrigatório");
      return;
    }
    if (!formTipo.trim()) {
      setFormError("Tipo de serviço é obrigatório");
      return;
    }
    if (!formAreaId) {
      setFormError("Área é obrigatória");
      return;
    }
    const valorEmpty = !formSlaValor.trim();
    const unidadeEmpty = !formSlaUnidade;
    if (valorEmpty !== unidadeEmpty) {
      setFormError(
        "Informe valor e unidade do SLA juntos, ou deixe ambos em branco."
      );
      return;
    }
    if (!valorEmpty) {
      const n = Number(formSlaValor.trim());
      if (!Number.isInteger(n) || n <= 0) {
        setFormError(
          "O valor do SLA deve ser um número inteiro maior que zero."
        );
        return;
      }
    }
    setSaving(true);
    setFormError(null);
    try {
      const slaPayload =
        valorEmpty && unidadeEmpty
          ? { sla_valor: null, sla_unidade: null }
          : {
              sla_valor: Number(formSlaValor.trim()),
              sla_unidade: formSlaUnidade as CatalogSlaUnidade,
            };
      const qualSchema = toQualificationSchema(formQualFields);
      const isChild = Boolean(formParentId);
      const payload = {
        nome: formNome.trim(),
        tipo_servico: formTipo.trim(),
        area_id: formAreaId,
        descricao: formDescricao.trim(),
        entregavel_valor: formEntregavel.trim() || null,
        as_group: !isChild && formAsGroup,
        complexidade:
          !isChild && formAsGroup
            ? null
            : ((formComplexidade || "M") as CatalogServiceComplexity),
        parent_service_id: formParentId || null,
        frases_gatilho: splitLines(formGatilhos),
        qualification_schema: qualSchema,
        system_ids: formSystemIds,
        process_ids: formProcessIds,
        ...slaPayload,
        sla_text: formSlaText.trim() || null,
        ...(tokensOn
          ? {
              custo_tokens: formCusto.trim()
                ? Number(formCusto.trim())
                : null,
            }
          : {}),
      };
      if (dialogMode === "create") {
        const created = await createCatalogService(payload);
        await persistDeliverables(created.id);
        toast.success("Serviço criado");
      } else if (editTarget) {
        await updateCatalogService(editTarget.id, payload);
        await persistDeliverables(editTarget.id);
        toast.success("Serviço atualizado");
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

  async function persistDeliverables(serviceId: string) {
    for (const d of draftDeliverables) {
      if (d._delete && d.id) {
        await deleteCatalogDeliverable(serviceId, d.id);
        continue;
      }
      if (d._delete || !d.nome.trim()) continue;
      const valorEmpty = !d.sla_valor.trim();
      const unidadeEmpty = !d.sla_unidade;
      if (valorEmpty !== unidadeEmpty) {
        throw new Error(
          "Informe valor e unidade do SLA do entregável juntos, ou deixe ambos em branco."
        );
      }
      const body = {
        nome: d.nome.trim(),
        descricao: d.descricao.trim(),
        metrica: d.metrica.trim() || null,
        unidade: d.unidade.trim() || null,
        ...(tokensOn
          ? {
              custo_tokens: d.custo_tokens.trim()
                ? Number(d.custo_tokens.trim())
                : null,
            }
          : {}),
        sla_text: d.sla_text.trim() || null,
        sla_valor: valorEmpty ? null : Number(d.sla_valor.trim()),
        sla_unidade: unidadeEmpty
          ? null
          : (d.sla_unidade as CatalogSlaUnidade),
      };
      if (d.id) {
        await updateCatalogDeliverable(serviceId, d.id, body);
      } else {
        await createCatalogDeliverable(serviceId, body);
      }
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteCatalogService(deleteTarget.id);
      toast.success("Serviço desativado");
      setDeleteTarget(null);
      await loadData();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao desativar");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-foursys-text-dim" />
            <Input
              placeholder="Buscar serviço..."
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
          <select
            value={tipoFilter}
            onChange={(e) => setTipoFilter(e.target.value)}
            className="h-9 rounded-md border border-white/10 bg-foursys-surface px-3 text-sm text-foursys-text-muted"
          >
            <option value="">Todos os tipos</option>
            {tipoOptions.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <select
            value={complexidadeFilter}
            onChange={(e) => setComplexidadeFilter(e.target.value)}
            className="h-9 rounded-md border border-white/10 bg-foursys-surface px-3 text-sm text-foursys-text-muted"
          >
            <option value="">Complexidade</option>
            <option value="P">P</option>
            <option value="M">M</option>
            <option value="G">G</option>
          </select>
          <select
            value={ativoFilter}
            onChange={(e) => setAtivoFilter(e.target.value)}
            className="h-9 rounded-md border border-white/10 bg-foursys-surface px-3 text-sm text-foursys-text-muted"
          >
            <option value="true">Ativos</option>
            <option value="false">Inativos</option>
            <option value="all">Todos</option>
          </select>
        </div>
        <Button variant="accent" onClick={openCreate}>
          <Plus className="h-4 w-4 mr-1" />
          Novo serviço
        </Button>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-foursys-accent" />
        </div>
      ) : services.length === 0 ? (
        <p className="text-sm text-foursys-text-muted py-8 text-center">
          Nenhum serviço encontrado.
        </p>
      ) : (
        <div className="rounded-lg border border-white/5 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/5 bg-white/[0.02]">
                <th className="text-left font-medium p-3">Nome</th>
                <th className="text-left font-medium p-3">Tipo</th>
                <th className="text-left font-medium p-3">Área</th>
                <th className="text-left font-medium p-3">Cx</th>
                <th className="text-left font-medium p-3">SLA</th>
                <th className="text-left font-medium p-3">Status</th>
                <th className="w-[100px] p-3" />
              </tr>
            </thead>
            <tbody>
              {services.map((service) => (
                <tr
                  key={service.id}
                  className="border-b border-white/5 last:border-0 hover:bg-white/[0.02]"
                >
                  <td className="p-3 font-medium">{service.nome}</td>
                  <td className="p-3 text-foursys-text-muted">
                    {service.tipo_servico}
                  </td>
                  <td className="p-3 text-foursys-text-muted">
                    {service.area_name ?? "—"}
                  </td>
                  <td className="p-3">{service.complexidade}</td>
                  <td className="p-3 text-foursys-text-muted">
                    {service.sla_valor != null && service.sla_unidade
                      ? formatSla(service.sla_valor, service.sla_unidade)
                      : service.sla_text
                        ? (
                            <span title={service.sla_text}>
                              {service.sla_text.length > 24
                                ? `${service.sla_text.slice(0, 24)}…`
                                : service.sla_text}
                            </span>
                          )
                        : "—"}
                  </td>
                  <td className="p-3">
                    {service.ativo ? "Ativo" : "Inativo"}
                  </td>
                  <td className="p-3">
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => openEdit(service)}
                        title="Editar"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      {service.ativo ? (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => setDeleteTarget(service)}
                          title="Desativar"
                        >
                          <Trash2 className="h-4 w-4 text-foursys-danger" />
                        </Button>
                      ) : null}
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
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {dialogMode === "create" ? "Novo serviço" : "Editar serviço"}
            </DialogTitle>
            <DialogDescription>
              Cadastro TokenLab E2 por área, com vínculos a sistemas e processos.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="svc-nome">Nome</Label>
              <Input
                id="svc-nome"
                value={formNome}
                onChange={(e) =>
                  setFormNome((e.target as HTMLInputElement).value)
                }
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="svc-tipo">Tipo</Label>
                <Input
                  id="svc-tipo"
                  value={formTipo}
                  onChange={(e) =>
                    setFormTipo((e.target as HTMLInputElement).value)
                  }
                  placeholder="Ex.: Demanda"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="svc-parent">Serviço pai (opcional)</Label>
                <select
                  id="svc-parent"
                  value={formParentId}
                  onChange={(e) => {
                    setFormParentId(e.target.value);
                    if (e.target.value) setFormAsGroup(false);
                  }}
                  className="h-9 w-full rounded-md border border-white/10 bg-foursys-surface px-3 text-sm"
                >
                  <option value="">Raiz (sem pai)</option>
                  {services
                    .filter(
                      (s) =>
                        !s.parent_service_id &&
                        s.id !== editTarget?.id &&
                        (!formAreaId || s.area_id === formAreaId)
                    )
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nome}
                      </option>
                    ))}
                </select>
              </div>
            </div>
            {!formParentId ? (
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={formAsGroup}
                  onChange={(e) => setFormAsGroup(e.target.checked)}
                />
                Agrupador (sem P/M/G — só navegação)
              </label>
            ) : null}
            {formParentId || !formAsGroup ? (
              <div className="space-y-1.5">
                <Label htmlFor="svc-cx">Complexidade</Label>
                <select
                  id="svc-cx"
                  value={formComplexidade || "M"}
                  onChange={(e) =>
                    setFormComplexidade(
                      e.target.value as CatalogServiceComplexity
                    )
                  }
                  className="h-9 w-full rounded-md border border-white/10 bg-foursys-surface px-3 text-sm"
                >
                  <option value="P">P — Pequena</option>
                  <option value="M">M — Média</option>
                  <option value="G">G — Grande</option>
                </select>
              </div>
            ) : (
              <p className="text-xs text-foursys-text-muted">
                Agrupador: complexidade fica nos subserviços.
              </p>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="svc-area">Área</Label>
              <select
                id="svc-area"
                value={formAreaId}
                onChange={(e) => setFormAreaId(e.target.value)}
                className="h-9 w-full rounded-md border border-white/10 bg-foursys-surface px-3 text-sm"
              >
                <option value="">Selecione</option>
                {areas.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="svc-desc">Descrição</Label>
              <textarea
                id="svc-desc"
                value={formDescricao}
                onChange={(e) => setFormDescricao(e.target.value)}
                className="min-h-[72px] w-full rounded-md border border-white/10 bg-foursys-surface px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="svc-ent">Entregável de valor (legado)</Label>
              <Input
                id="svc-ent"
                value={formEntregavel}
                onChange={(e) =>
                  setFormEntregavel((e.target as HTMLInputElement).value)
                }
                disabled={draftDeliverables.some((d) => d.nome.trim() && !d._delete)}
              />
              {draftDeliverables.some((d) => d.nome.trim() && !d._delete) ? (
                <p className="text-xs text-foursys-text-muted">
                  Legado — use a lista Entregáveis abaixo como fonte de verdade.
                </p>
              ) : null}
            </div>
            <div className="space-y-2 rounded-md border border-white/10 p-3">
              <div className="flex items-center justify-between gap-2">
                <Label>Entregáveis</Label>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    setDraftDeliverables((prev) => [
                      ...prev,
                      {
                        nome: "",
                        descricao: "",
                        metrica: "",
                        unidade: "",
                        custo_tokens: "",
                        sla_valor: "",
                        sla_unidade: "",
                        sla_text: "",
                      },
                    ])
                  }
                >
                  <Plus className="h-3.5 w-3.5 mr-1" />
                  Adicionar
                </Button>
              </div>
              <p className="text-xs text-foursys-text-muted">
                SLA vazio herda do serviço. Cada linha tem custo próprio.
              </p>
              {draftDeliverables.map((d, idx) =>
                d._delete ? null : (
                  <div
                    key={d.id ?? `new-${idx}`}
                    className="space-y-2 border-t border-white/5 pt-2"
                  >
                    <div className="flex gap-2">
                      <Input
                        placeholder="Nome *"
                        value={d.nome}
                        onChange={(e) => {
                          const v = (e.target as HTMLInputElement).value;
                          setDraftDeliverables((prev) =>
                            prev.map((x, i) =>
                              i === idx ? { ...x, nome: v } : x
                            )
                          );
                        }}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={() =>
                          setDraftDeliverables((prev) =>
                            prev
                              .map((x, i) =>
                                i === idx
                                  ? x.id
                                    ? { ...x, _delete: true }
                                    : null
                                  : x
                              )
                              .filter(Boolean) as DraftDeliverable[]
                          )
                        }
                        title="Remover"
                      >
                        <Trash2 className="h-4 w-4 text-foursys-danger" />
                      </Button>
                    </div>
                    <Input
                      placeholder="Descrição"
                      value={d.descricao}
                      onChange={(e) => {
                        const v = (e.target as HTMLInputElement).value;
                        setDraftDeliverables((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, descricao: v } : x
                          )
                        );
                      }}
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <Input
                        placeholder="Métrica"
                        value={d.metrica}
                        onChange={(e) => {
                          const v = (e.target as HTMLInputElement).value;
                          setDraftDeliverables((prev) =>
                            prev.map((x, i) =>
                              i === idx ? { ...x, metrica: v } : x
                            )
                          );
                        }}
                      />
                      <Input
                        placeholder="Unidade"
                        value={d.unidade}
                        onChange={(e) => {
                          const v = (e.target as HTMLInputElement).value;
                          setDraftDeliverables((prev) =>
                            prev.map((x, i) =>
                              i === idx ? { ...x, unidade: v } : x
                            )
                          );
                        }}
                      />
                    </div>
                    {tokensOn ? (
                      <Input
                        type="number"
                        min={0}
                        placeholder="Custo tokens"
                        value={d.custo_tokens}
                        onChange={(e) => {
                          const v = (e.target as HTMLInputElement).value;
                          setDraftDeliverables((prev) =>
                            prev.map((x, i) =>
                              i === idx ? { ...x, custo_tokens: v } : x
                            )
                          );
                        }}
                      />
                    ) : null}
                    <div className="grid grid-cols-2 gap-2">
                      <Input
                        type="number"
                        min={1}
                        placeholder="SLA valor"
                        value={d.sla_valor}
                        onChange={(e) => {
                          const v = (e.target as HTMLInputElement).value;
                          setDraftDeliverables((prev) =>
                            prev.map((x, i) =>
                              i === idx ? { ...x, sla_valor: v } : x
                            )
                          );
                        }}
                      />
                      <select
                        value={d.sla_unidade}
                        onChange={(e) => {
                          const v = e.target.value as "" | CatalogSlaUnidade;
                          setDraftDeliverables((prev) =>
                            prev.map((x, i) =>
                              i === idx ? { ...x, sla_unidade: v } : x
                            )
                          );
                        }}
                        className="h-9 w-full rounded-md border border-white/10 bg-foursys-surface px-3 text-sm"
                      >
                        <option value="">SLA herda serviço</option>
                        <option value="horas_corridas">Horas (corridas)</option>
                        <option value="dias_corridos">Dias corridos</option>
                        <option value="dias_uteis">Dias úteis</option>
                      </select>
                    </div>
                  </div>
                )
              )}
            </div>
            {tokensOn ? (
              <div className="space-y-1.5">
                <Label htmlFor="svc-custo">Custo em tokens (serviço / fallback)</Label>
                <Input
                  id="svc-custo"
                  type="number"
                  min={0}
                  value={formCusto}
                  onChange={(e) =>
                    setFormCusto((e.target as HTMLInputElement).value)
                  }
                />
              </div>
            ) : null}
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="svc-sla-valor">SLA (valor)</Label>
                  <Input
                    id="svc-sla-valor"
                    type="number"
                    min={1}
                    value={formSlaValor}
                    onChange={(e) =>
                      setFormSlaValor((e.target as HTMLInputElement).value)
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="svc-sla-unidade">Unidade</Label>
                  <select
                    id="svc-sla-unidade"
                    value={formSlaUnidade}
                    onChange={(e) =>
                      setFormSlaUnidade(
                        e.target.value as "" | CatalogSlaUnidade
                      )
                    }
                    className="h-9 w-full rounded-md border border-white/10 bg-foursys-surface px-3 text-sm"
                  >
                    <option value="">Sem SLA tipado</option>
                    <option value="horas_corridas">Horas (corridas)</option>
                    <option value="dias_corridos">Dias corridos</option>
                    <option value="dias_uteis">Dias úteis</option>
                  </select>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="svc-sla-text">Notas de SLA (opcional)</Label>
                <textarea
                  id="svc-sla-text"
                  value={formSlaText}
                  onChange={(e) => setFormSlaText(e.target.value)}
                  placeholder="Ex.: expediente, exceções, feriados…"
                  className="min-h-[64px] w-full rounded-md border border-white/10 bg-foursys-surface px-3 py-2 text-sm"
                />
              </div>
              <p className="text-xs text-foursys-text-muted">
                Dias úteis não consideram feriados.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="svc-gat">Palavras-chave (uma por linha)</Label>
              <textarea
                id="svc-gat"
                value={formGatilhos}
                onChange={(e) => setFormGatilhos(e.target.value)}
                className="min-h-[64px] w-full rounded-md border border-white/10 bg-foursys-surface px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label>Formulário de qualificação</Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setFormQualFields((prev) => [...prev, emptyQualField()])
                  }
                >
                  <Plus className="h-3.5 w-3.5 mr-1" />
                  Campo
                </Button>
              </div>
              {formQualFields.length === 0 ? (
                <p className="text-xs text-foursys-text-muted">
                  Sem campos. Adicione perguntas tipadas (texto, lista, sim/não,
                  número). Soft gate na demanda Tokens.
                </p>
              ) : (
                <div className="space-y-3">
                  {formQualFields.map((field, idx) => (
                    <div
                      key={field.id}
                      className="rounded-md border border-white/10 p-3 space-y-2"
                    >
                      <div className="grid gap-2 sm:grid-cols-3">
                        <div className="space-y-1 sm:col-span-2">
                          <Label>Pergunta</Label>
                          <Input
                            value={field.label}
                            onChange={(e) => {
                              const v = (e.target as HTMLInputElement).value;
                              setFormQualFields((prev) =>
                                prev.map((f, i) =>
                                  i === idx ? { ...f, label: v } : f
                                )
                              );
                            }}
                            placeholder="Ex.: Qual o prazo desejado?"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label>Tipo</Label>
                          <select
                            value={field.type}
                            onChange={(e) => {
                              const type = e.target
                                .value as QualificationFieldType;
                              setFormQualFields((prev) =>
                                prev.map((f, i) =>
                                  i === idx ? { ...f, type } : f
                                )
                              );
                            }}
                            className="h-9 w-full rounded-md border border-white/10 bg-foursys-surface px-3 text-sm"
                          >
                            <option value="text">Texto</option>
                            <option value="select">Lista</option>
                            <option value="boolean">Sim/Não</option>
                            <option value="number">Número</option>
                          </select>
                        </div>
                      </div>
                      {field.type === "select" ? (
                        <div className="space-y-1">
                          <Label>Opções (uma por linha)</Label>
                          <textarea
                            value={field.optionsText}
                            onChange={(e) => {
                              const optionsText = e.target.value;
                              setFormQualFields((prev) =>
                                prev.map((f, i) =>
                                  i === idx ? { ...f, optionsText } : f
                                )
                              );
                            }}
                            className="min-h-[56px] w-full rounded-md border border-white/10 bg-foursys-surface px-3 py-2 text-sm"
                          />
                        </div>
                      ) : null}
                      <div className="flex items-center justify-between">
                        <label className="flex items-center gap-2 text-sm">
                          <input
                            type="checkbox"
                            checked={field.required}
                            onChange={(e) => {
                              const required = e.target.checked;
                              setFormQualFields((prev) =>
                                prev.map((f, i) =>
                                  i === idx ? { ...f, required } : f
                                )
                              );
                            }}
                          />
                          Obrigatório
                        </label>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            setFormQualFields((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>Sistemas vinculados</Label>
              <div className="max-h-28 overflow-y-auto rounded-md border border-white/10 p-2 space-y-1">
                {systems.length === 0 ? (
                  <p className="text-xs text-foursys-text-muted">
                    Nenhum sistema cadastrado.
                  </p>
                ) : (
                  systems.map((s) => (
                    <label
                      key={s.id}
                      className="flex items-center gap-2 text-sm"
                    >
                      <input
                        type="checkbox"
                        checked={formSystemIds.includes(s.id)}
                        onChange={() =>
                          toggleId(formSystemIds, s.id, setFormSystemIds)
                        }
                      />
                      {s.name}
                    </label>
                  ))
                )}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Processos vinculados</Label>
              <div className="max-h-28 overflow-y-auto rounded-md border border-white/10 p-2 space-y-1">
                {processes.length === 0 ? (
                  <p className="text-xs text-foursys-text-muted">
                    Nenhum processo cadastrado.
                  </p>
                ) : (
                  processes.map((p) => (
                    <label
                      key={p.id}
                      className="flex items-center gap-2 text-sm"
                    >
                      <input
                        type="checkbox"
                        checked={formProcessIds.includes(p.id)}
                        onChange={() =>
                          toggleId(formProcessIds, p.id, setFormProcessIds)
                        }
                      />
                      {p.process_name}
                    </label>
                  ))
                )}
              </div>
            </div>
            {formError ? (
              <p className="text-sm text-foursys-danger">{formError}</p>
            ) : null}
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDialogMode(null)}>
              Descartar alterações
            </Button>
            <Button variant="accent" onClick={handleSave} disabled={saving}>
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                "Salvar serviço"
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
            <DialogTitle>Desativar serviço?</DialogTitle>
            <DialogDescription>
              Soft-delete: o serviço &quot;{deleteTarget?.nome}&quot; ficará
              inativo e sairá do índice ativo.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDeleteTarget(null)}>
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
                "Desativar"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
