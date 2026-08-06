"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  createTokensDemand,
  getCatalogAreas,
  getCatalogDeliverables,
  getCatalogServices,
  getTokensBalances,
  getTokensCapacity,
  getTokensDemands,
  transitionTokensDemand,
  upsertTokensCapacity,
} from "@/lib/supabase-queries";
import { useTokensModuleEnabled } from "@/hooks/use-tokens-module-enabled";
import { TokensAnalyticsPanel } from "@/components/dashboard/tokens-analytics-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { formatSla, isSlaOverdue } from "@/lib/catalog/sla";
import type {
  CatalogArea,
  CatalogService,
  QualificationField,
  TokensBalance,
  TokensCapacity,
  TokensDemand,
  TokensDemandStatus,
} from "@/types";

function currentCompetencia(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

const NEXT_ACTIONS: Partial<
  Record<TokensDemandStatus, { label: string; status: TokensDemandStatus }[]>
> = {
  criada: [
    { label: "Priorizar", status: "priorizada" },
    { label: "Cancelar", status: "cancelada" },
  ],
  priorizada: [
    { label: "Executar", status: "executada" },
    { label: "Cancelar", status: "cancelada" },
  ],
  executada: [
    { label: "Concluir", status: "concluida" },
    { label: "Cancelar", status: "cancelada" },
  ],
};

type TokensTab = "balances" | "capacity" | "demands" | "analytics";

export default function TokensPage() {
  const enabled = useTokensModuleEnabled();
  const [competencia, setCompetencia] = useState(currentCompetencia);
  const [tab, setTab] = useState<TokensTab>("balances");
  const [areas, setAreas] = useState<CatalogArea[]>([]);
  const [capacity, setCapacity] = useState<TokensCapacity[]>([]);
  const [balances, setBalances] = useState<TokensBalance[]>([]);
  const [demands, setDemands] = useState<TokensDemand[]>([]);
  const [loading, setLoading] = useState(true);

  const [capAreaId, setCapAreaId] = useState("");
  const [capTokens, setCapTokens] = useState("160");
  const [capHeadcount, setCapHeadcount] = useState("");
  const [demandTitle, setDemandTitle] = useState("");
  const [demandAreaId, setDemandAreaId] = useState("");
  const [demandCusto, setDemandCusto] = useState("8");
  const [demandServiceId, setDemandServiceId] = useState("");
  const [demandServices, setDemandServices] = useState<CatalogService[]>([]);
  const [selectedDeliverablesHint, setSelectedDeliverablesHint] = useState<
    string | null
  >(null);
  const [qualSchema, setQualSchema] = useState<QualificationField[]>([]);
  const [qualAnswers, setQualAnswers] = useState<
    Record<string, string | number | boolean | null>
  >({});
  const [qualIncompleteHint, setQualIncompleteHint] = useState(false);

  const overdraftCount = useMemo(
    () => balances.filter((b) => b.overdraft).length,
    [balances]
  );

  const load = useCallback(async () => {
    if (enabled !== true) return;
    setLoading(true);
    try {
      const [a, c, b, d] = await Promise.all([
        getCatalogAreas(),
        getTokensCapacity({ competencia }),
        getTokensBalances({ competencia }),
        getTokensDemands({ competencia }),
      ]);
      setAreas(a);
      setCapacity(c);
      setBalances(b);
      setDemands(d);
      // Defaults só na 1ª carga — não recriar load ao mudar o select
      setCapAreaId((prev) => prev || a[0]?.id || "");
      setDemandAreaId((prev) => prev || a[0]?.id || "");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao carregar Tokens");
    } finally {
      setLoading(false);
    }
  }, [enabled, competencia]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (enabled !== true || !demandAreaId) {
      setDemandServices([]);
      return;
    }
    let cancelled = false;
    void getCatalogServices({ area_id: demandAreaId, ativo: true })
      .then((list) => {
        if (!cancelled) {
          setDemandServices(list);
          setDemandServiceId((prev) =>
            list.some((s) => s.id === prev) ? prev : ""
          );
        }
      })
      .catch(() => {
        if (!cancelled) setDemandServices([]);
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, demandAreaId]);

  useEffect(() => {
    if (!demandServiceId) {
      setSelectedDeliverablesHint(null);
      setQualSchema([]);
      setQualAnswers({});
      setQualIncompleteHint(false);
      return;
    }
    const service = demandServices.find((s) => s.id === demandServiceId);
    const schema = (service?.qualification_schema ?? []) as QualificationField[];
    setQualSchema(schema);
    setQualAnswers({});
    setQualIncompleteHint(false);

    let cancelled = false;
    void getCatalogDeliverables(demandServiceId)
      .then((rows) => {
        if (cancelled) return;
        if (!rows.length) {
          setSelectedDeliverablesHint(null);
          return;
        }
        const names = rows.map((r) => r.nome).join(", ");
        const sum = rows.reduce(
          (acc, r) => acc + (r.custo_tokens ?? 0),
          0
        );
        const hasCost = rows.some((r) => r.custo_tokens != null);
        setSelectedDeliverablesHint(
          hasCost
            ? `Entregáveis: ${names} · Σ ${sum} tokens`
            : `Entregáveis: ${names}`
        );
        if (!demandCusto || demandCusto === "0" || demandCusto === "8") {
          if (hasCost && sum > 0) setDemandCusto(String(sum));
        }
      })
      .catch(() => {
        if (!cancelled) setSelectedDeliverablesHint(null);
      });
    return () => {
      cancelled = true;
    };
  }, [demandServiceId, demandServices]);

  if (enabled === null) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-foursys-accent" />
      </div>
    );
  }

  if (!enabled) {
    return (
      <div className="p-6">
        <h1 className="text-2xl font-semibold">Tokens</h1>
        <p className="mt-2 text-sm text-foursys-text-muted">
          Módulo desabilitado. Defina{" "}
          <code className="text-xs">TOKENS_MODULE_ENABLED=true</code> no
          ambiente do servidor e faça redeploy.
        </p>
      </div>
    );
  }

  async function saveCapacity() {
    try {
      await upsertTokensCapacity({
        area_id: capAreaId,
        competencia,
        capacity_tokens: Number(capTokens) || 0,
        headcount: capHeadcount ? Number(capHeadcount) : null,
      });
      toast.success("Capacidade salva");
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao salvar");
    }
  }

  async function saveDemand() {
    try {
      const created = await createTokensDemand({
        title: demandTitle,
        area_id: demandAreaId,
        competencia,
        custo_tokens: Number(demandCusto) || 0,
        service_id: demandServiceId || null,
        qualification_answers: qualSchema.length ? qualAnswers : null,
      });
      if (created.qualification_incomplete) {
        toast.success("Demanda criada — formulário incompleto (soft)");
        setQualIncompleteHint(true);
      } else {
        toast.success("Demanda criada (sem reserva)");
        setQualIncompleteHint(false);
      }
      setDemandTitle("");
      setDemandServiceId("");
      setQualSchema([]);
      setQualAnswers({});
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao criar");
    }
  }

  async function onTransition(id: string, status: TokensDemandStatus) {
    try {
      await transitionTokensDemand(id, status);
      toast.success(`Status → ${status}`);
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro na transição");
    }
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-foursys-text">Tokens</h1>
          <p className="text-sm text-foursys-text-muted mt-1">
            Capacidade, demandas e saldo por área (competência mensal).
          </p>
        </div>
        <div className="space-y-1">
          <Label htmlFor="comp">Competência</Label>
          <Input
            id="comp"
            type="month"
            value={competencia}
            onChange={(e) =>
              setCompetencia((e.target as HTMLInputElement).value)
            }
            className="w-44"
          />
        </div>
      </div>

      {overdraftCount > 0 ? (
        <div className="rounded-md border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
          Overdraft: {overdraftCount} área(s) com saldo negativo nesta
          competência. Operações não são bloqueadas.
        </div>
      ) : null}

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-foursys-accent" />
        </div>
      ) : (
        <Tabs
          value={tab}
          onValueChange={(v) => setTab(v as TokensTab)}
        >
          <TabsList>
            <TabsTrigger value="balances">Saldo</TabsTrigger>
            <TabsTrigger value="capacity">Capacidade</TabsTrigger>
            <TabsTrigger value="demands">Demandas</TabsTrigger>
            <TabsTrigger value="analytics">Analytics</TabsTrigger>
          </TabsList>

          <TabsContent value="balances" className="mt-4 space-y-3">
            {balances.length === 0 ? (
              <p className="text-sm text-foursys-text-muted">
                Sem capacidade cadastrada para esta competência.
              </p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/5 text-left">
                    <th className="p-2">Área</th>
                    <th className="p-2">Capacidade</th>
                    <th className="p-2">Reservado</th>
                    <th className="p-2">Consumido</th>
                    <th className="p-2">Disponível</th>
                  </tr>
                </thead>
                <tbody>
                  {balances.map((b) => (
                    <tr key={`${b.area_id}-${b.competencia}`} className="border-b border-white/5">
                      <td className="p-2">{b.area_name ?? b.area_id}</td>
                      <td className="p-2">{b.capacity_tokens}</td>
                      <td className="p-2">{b.reserved_tokens}</td>
                      <td className="p-2">{b.consumed_tokens}</td>
                      <td
                        className={`p-2 font-medium ${
                          b.overdraft ? "text-amber-300" : ""
                        }`}
                      >
                        {b.available_tokens}
                        {b.overdraft ? " ⚠" : ""}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </TabsContent>

          <TabsContent value="capacity" className="mt-4 space-y-4">
            <div className="grid gap-3 sm:grid-cols-4 max-w-3xl">
              <div className="space-y-1 sm:col-span-2">
                <Label>Área</Label>
                <select
                  value={capAreaId}
                  onChange={(e) => setCapAreaId(e.target.value)}
                  className="h-9 w-full rounded-md border border-white/10 bg-foursys-surface px-3 text-sm"
                >
                  {areas.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Capacidade (tokens)</Label>
                <Input
                  value={capTokens}
                  onChange={(e) =>
                    setCapTokens((e.target as HTMLInputElement).value)
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Headcount</Label>
                <Input
                  value={capHeadcount}
                  onChange={(e) =>
                    setCapHeadcount((e.target as HTMLInputElement).value)
                  }
                />
              </div>
            </div>
            <Button variant="accent" onClick={saveCapacity}>
              Salvar capacidade
            </Button>
            <ul className="text-sm space-y-1 text-foursys-text-muted">
              {capacity.map((c) => (
                <li key={c.id}>
                  {c.area_name}: {c.capacity_tokens} tokens
                  {c.headcount != null ? ` · HC ${c.headcount}` : ""}
                </li>
              ))}
            </ul>
          </TabsContent>

          <TabsContent value="demands" className="mt-4 space-y-4">
            <div className="grid gap-3 sm:grid-cols-4 max-w-3xl">
              <div className="space-y-1 sm:col-span-2">
                <Label>Título</Label>
                <Input
                  value={demandTitle}
                  onChange={(e) =>
                    setDemandTitle((e.target as HTMLInputElement).value)
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Área</Label>
                <select
                  value={demandAreaId}
                  onChange={(e) => setDemandAreaId(e.target.value)}
                  className="h-9 w-full rounded-md border border-white/10 bg-foursys-surface px-3 text-sm"
                >
                  {areas.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Custo tokens</Label>
                <Input
                  value={demandCusto}
                  onChange={(e) =>
                    setDemandCusto((e.target as HTMLInputElement).value)
                  }
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label>Serviço (opcional)</Label>
                <select
                  value={demandServiceId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setDemandServiceId(id);
                    const svc = demandServices.find((s) => s.id === id);
                    if (svc?.custo_tokens != null) {
                      setDemandCusto(String(svc.custo_tokens));
                    }
                  }}
                  className="h-9 w-full rounded-md border border-white/10 bg-foursys-surface px-3 text-sm"
                >
                  <option value="">Sem serviço vinculado</option>
                  {demandServices
                    .filter((s) => {
                      const hasKids = demandServices.some(
                        (c) => c.parent_service_id === s.id
                      );
                      return !hasKids && s.complexidade != null;
                    })
                    .map((s) => {
                      const parent = s.parent_service_id
                        ? demandServices.find((p) => p.id === s.parent_service_id)
                        : null;
                      const label = parent
                        ? `${parent.nome} › ${s.nome} (${s.complexidade})`
                        : `${s.nome} (${s.complexidade})`;
                      return (
                        <option key={s.id} value={s.id}>
                          {label}
                        </option>
                      );
                    })}
                </select>
                <p className="text-xs text-foursys-text-muted mt-1">
                  Só subserviços/folhas debitáveis (pais com filhos ficam de
                  fora).
                </p>
                {selectedDeliverablesHint ? (
                  <p className="text-xs text-foursys-text-muted mt-1">
                    {selectedDeliverablesHint}
                  </p>
                ) : null}
              </div>
              {qualSchema.length > 0 ? (
                <div className="sm:col-span-4 space-y-3 rounded-md border border-white/10 p-3">
                  <p className="text-sm font-medium">Qualificação do serviço</p>
                  <p className="text-xs text-foursys-text-muted">
                    Campos obrigatórios vazios não bloqueiam a criação — a
                    demanda fica marcada como incompleta.
                  </p>
                  {qualSchema.map((field) => (
                    <div key={field.id} className="space-y-1">
                      <Label>
                        {field.label}
                        {field.required ? " *" : ""}
                      </Label>
                      {field.type === "boolean" ? (
                        <select
                          value={
                            qualAnswers[field.id] === true
                              ? "true"
                              : qualAnswers[field.id] === false
                                ? "false"
                                : ""
                          }
                          onChange={(e) => {
                            const v = e.target.value;
                            setQualAnswers((prev) => ({
                              ...prev,
                              [field.id]:
                                v === "" ? null : v === "true",
                            }));
                          }}
                          className="h-9 w-full max-w-xs rounded-md border border-white/10 bg-foursys-surface px-3 text-sm"
                        >
                          <option value="">—</option>
                          <option value="true">Sim</option>
                          <option value="false">Não</option>
                        </select>
                      ) : field.type === "select" ? (
                        <select
                          value={String(qualAnswers[field.id] ?? "")}
                          onChange={(e) =>
                            setQualAnswers((prev) => ({
                              ...prev,
                              [field.id]: e.target.value || null,
                            }))
                          }
                          className="h-9 w-full max-w-md rounded-md border border-white/10 bg-foursys-surface px-3 text-sm"
                        >
                          <option value="">—</option>
                          {(field.options ?? []).map((o) => (
                            <option key={o} value={o}>
                              {o}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <Input
                          type={field.type === "number" ? "number" : "text"}
                          value={
                            qualAnswers[field.id] == null
                              ? ""
                              : String(qualAnswers[field.id])
                          }
                          onChange={(e) => {
                            const raw = (e.target as HTMLInputElement).value;
                            setQualAnswers((prev) => ({
                              ...prev,
                              [field.id]:
                                field.type === "number"
                                  ? raw === ""
                                    ? null
                                    : Number(raw)
                                  : raw,
                            }));
                          }}
                          className="max-w-md"
                        />
                      )}
                    </div>
                  ))}
                  {qualIncompleteHint ? (
                    <p className="text-xs text-amber-300">
                      Última criação ficou com formulário incompleto.
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>
            <Button variant="accent" onClick={saveDemand}>
              Criar demanda
            </Button>

            <div className="space-y-2">
              {demands.map((d) => {
                const tipado =
                  d.sla_valor != null && d.sla_unidade != null;
                const overdue =
                  tipado &&
                  isSlaOverdue({
                    dueAt: d.sla_due_at,
                    status: d.status,
                  });
                return (
                <div
                  key={d.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-white/5 px-3 py-2"
                >
                  <div>
                    <p className="font-medium text-sm">{d.title}</p>
                    <p className="text-xs text-foursys-text-muted">
                      {d.area_name} · {d.status} · {d.custo_tokens} tokens
                      {tipado && !overdue
                        ? ` · SLA ${formatSla(d.sla_valor!, d.sla_unidade!)}`
                        : null}
                      {d.qualification_incomplete
                        ? " · Qualificação incompleta"
                        : null}
                    </p>
                    {overdue ? (
                      <Badge variant="destructive" className="mt-1">
                        SLA estourado
                      </Badge>
                    ) : null}
                  </div>
                  <div className="flex gap-1">
                    {(NEXT_ACTIONS[d.status] ?? []).map((a) => (
                      <Button
                        key={a.status}
                        size="sm"
                        variant="ghost"
                        onClick={() => onTransition(d.id, a.status)}
                      >
                        {a.label}
                      </Button>
                    ))}
                  </div>
                </div>
                );
              })}
            </div>
          </TabsContent>

          <TabsContent value="analytics" className="mt-4">
            <TokensAnalyticsPanel />
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
