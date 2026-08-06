"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Loader2, Minus, Plus } from "lucide-react";
import { VersionDiffCanvas } from "./version-diff-canvas";
import { VersionMetadataPanel } from "./version-metadata-panel";
import {
  buildHighlightMaps,
  describeEdgeChange,
  describeNodeChange,
  formatVersionOption,
  isDiffEmpty,
} from "./version-diff-utils";
import { diffFlowcharts } from "@/lib/flowchart/diff-flowchart";
import {
  getFlowchartVersion,
  listFlowchartVersions,
} from "@/lib/supabase-queries";
import type { FlowchartVersionSummary, ProcessFlowchart, ReactFlowJson } from "@/types";

type ViewMode = "single" | "compare";

interface Props {
  processId: string;
  activeVersion: number;
  onClose: () => void;
  onRestoreToDraft: (version: number, json: ReactFlowJson) => void;
  onPublishRestore: (version: number, json: ReactFlowJson) => void;
}

function CanvasSkeleton() {
  return (
    <div className="flex min-h-[60vh] w-full animate-pulse items-center justify-center rounded-md border border-white/10 bg-foursys-surface-2">
      <Loader2 className="h-6 w-6 animate-spin text-foursys-text-muted" />
    </div>
  );
}

/**
 * Painel full-page na área principal — histórico de versões (EDIT-09 gap closure).
 */
export function VersionViewPanel({
  processId,
  activeVersion,
  onClose,
  onRestoreToDraft,
  onPublishRestore,
}: Props) {
  const [panelMode, setPanelMode] = useState<ViewMode>("single");
  const [versions, setVersions] = useState<FlowchartVersionSummary[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [singleVersion, setSingleVersion] = useState<number | null>(null);
  const [singleFlowchart, setSingleFlowchart] =
    useState<ProcessFlowchart | null>(null);
  const [loadingSingle, setLoadingSingle] = useState(false);

  const [versionA, setVersionA] = useState<number | null>(null);
  const [versionB, setVersionB] = useState<number | null>(null);
  const [flowchartA, setFlowchartA] = useState<ProcessFlowchart | null>(null);
  const [flowchartB, setFlowchartB] = useState<ProcessFlowchart | null>(null);
  const [loadingCompare, setLoadingCompare] = useState(false);
  const [includeLayoutChanges, setIncludeLayoutChanges] = useState(false);

  useEffect(() => {
    let cancelled = false;

    listFlowchartVersions(processId)
      .then((list) => {
        if (cancelled) return;
        setVersions(list);
        if (list.length >= 1) {
          setSingleVersion(list[0].version);
        }
        if (list.length >= 2) {
          setVersionB(list[0].version);
          setVersionA(list[1].version);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Erro ao carregar versões"
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingList(false);
      });

    return () => {
      cancelled = true;
    };
  }, [processId]);

  useEffect(() => {
    if (panelMode !== "single" || singleVersion == null) return;

    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loading ao trocar versão selecionada
    setLoadingSingle(true);

    getFlowchartVersion(processId, singleVersion)
      .then((fc) => {
        if (!cancelled) setSingleFlowchart(fc);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Erro ao carregar versão"
          );
          setSingleFlowchart(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingSingle(false);
      });

    return () => {
      cancelled = true;
    };
  }, [processId, panelMode, singleVersion]);

  useEffect(() => {
    if (panelMode !== "compare" || versionA == null || versionB == null) {
      return;
    }

    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loading ao trocar par A/B
    setLoadingCompare(true);

    Promise.all([
      getFlowchartVersion(processId, versionA),
      getFlowchartVersion(processId, versionB),
    ])
      .then(([a, b]) => {
        if (cancelled) return;
        setFlowchartA(a);
        setFlowchartB(b);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Erro ao carregar fluxogramas"
          );
          setFlowchartA(null);
          setFlowchartB(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingCompare(false);
      });

    return () => {
      cancelled = true;
    };
  }, [processId, panelMode, versionA, versionB]);

  const diff = useMemo(() => {
    if (
      panelMode !== "compare" ||
      !flowchartA?.reactflow_json ||
      !flowchartB?.reactflow_json
    ) {
      return null;
    }
    return diffFlowcharts(flowchartA.reactflow_json, flowchartB.reactflow_json, {
      includeLayoutChanges,
    });
  }, [panelMode, flowchartA, flowchartB, includeLayoutChanges]);

  const { mapA, mapB } = useMemo(() => {
    if (!diff) {
      return {
        mapA: new Map(),
        mapB: new Map(),
      };
    }
    return buildHighlightMaps(diff, includeLayoutChanges);
  }, [diff, includeLayoutChanges]);

  const changeItems = useMemo(() => {
    if (!diff) return [];
    const items: { key: string; kind: string; text: string }[] = [];

    for (const node of diff.nodes) {
      if (node.kind === "layout-only" && !includeLayoutChanges) continue;
      items.push({
        key: `node-${node.id}-${node.kind}`,
        kind: node.kind,
        text: describeNodeChange(node.kind, node.label),
      });
    }

    for (const edge of diff.edges) {
      items.push({
        key: `edge-${edge.key}-${edge.kind}`,
        kind: edge.kind,
        text: describeEdgeChange(
          edge.kind,
          edge.source,
          edge.target,
          edge.label
        ),
      });
    }

    return items;
  }, [diff, includeLayoutChanges]);

  const singleMeta = useMemo(() => {
    const v = versions.find((item) => item.version === singleVersion);
    return v ? formatVersionOption(v) : null;
  }, [versions, singleVersion]);

  const labelA = useMemo(() => {
    const v = versions.find((item) => item.version === versionA);
    return v ? `[A] ${formatVersionOption(v)}` : "Versão A";
  }, [versions, versionA]);

  const labelB = useMemo(() => {
    const v = versions.find((item) => item.version === versionB);
    return v ? `[B] ${formatVersionOption(v)}` : "Versão B";
  }, [versions, versionB]);

  const identical =
    diff != null && isDiffEmpty(diff, includeLayoutChanges);

  const canCompare = versions.length >= 2;

  const handleSingleVersionChange = useCallback((value: string) => {
    const next = Number(value);
    if (!Number.isNaN(next)) setSingleVersion(next);
  }, []);

  const handleVersionAChange = useCallback((value: string) => {
    const next = Number(value);
    if (!Number.isNaN(next)) setVersionA(next);
  }, []);

  const handleVersionBChange = useCallback((value: string) => {
    const next = Number(value);
    if (!Number.isNaN(next)) setVersionB(next);
  }, []);

  const restoreFromVersion = useCallback(
    async (version: number, mode: "draft" | "publish") => {
      try {
        const fc = await getFlowchartVersion(processId, version);
        if (!fc?.reactflow_json) {
          setError("Versão sem conteúdo editável.");
          return;
        }
        if (mode === "draft") {
          onRestoreToDraft(version, fc.reactflow_json);
        } else {
          onPublishRestore(version, fc.reactflow_json);
        }
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Erro ao carregar versão"
        );
      }
    },
    [processId, onRestoreToDraft, onPublishRestore]
  );

  const singleSummary = useMemo(
    () => versions.find((item) => item.version === singleVersion) ?? null,
    [versions, singleVersion]
  );

  const summaryA = useMemo(
    () => versions.find((item) => item.version === versionA) ?? null,
    [versions, versionA]
  );

  const summaryB = useMemo(
    () => versions.find((item) => item.version === versionB) ?? null,
    [versions, versionB]
  );

  return (
    <div className="flex flex-col gap-4 w-full">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-sm font-semibold text-foursys-text">
              Histórico de versões
            </h2>
            <div className="flex rounded-md border border-white/10 p-0.5">
              <Button
                type="button"
                size="sm"
                variant={panelMode === "single" ? "secondary" : "ghost"}
                className="h-8 text-xs"
                onClick={() => setPanelMode("single")}
              >
                Ver versão
              </Button>
              <Button
                type="button"
                size="sm"
                variant={panelMode === "compare" ? "secondary" : "ghost"}
                className="h-8 text-xs"
                disabled={!canCompare}
                title={
                  canCompare
                    ? undefined
                    : "Precisa de pelo menos 2 versões para comparar"
                }
                onClick={() => setPanelMode("compare")}
              >
                Comparar versões
              </Button>
            </div>
          </div>
          <p className="text-xs text-foursys-text-muted">
            Inclui versões substituídas (ex.: bootstrap ou importações anteriores).
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={onClose}
          title="Voltar ao editor"
        >
          <ArrowLeft className="h-3.5 w-3.5 mr-1" />
          Voltar ao editor
        </Button>
      </div>

      {error && (
        <p className="rounded-md border border-red-500/40 bg-red-950/30 px-3 py-2 text-sm text-red-300">
          {error}
        </p>
      )}

      {panelMode === "single" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-end gap-4">
            <div className="flex min-w-[220px] flex-col gap-1.5">
              <Label htmlFor="version-single">Versão</Label>
              <select
                id="version-single"
                className="h-9 rounded-md border border-white/10 bg-foursys-surface-2 px-2 text-sm"
                value={singleVersion ?? ""}
                onChange={(e) => handleSingleVersionChange(e.target.value)}
                disabled={loadingList || versions.length === 0}
              >
                {versions.map((v) => (
                  <option key={v.version} value={v.version}>
                    {formatVersionOption(v)}
                  </option>
                ))}
              </select>
            </div>
            {singleMeta && (
              <Badge variant="outline" className="text-xs mb-0.5">
                {singleMeta}
              </Badge>
            )}
          </div>

          {singleSummary && (
            <VersionMetadataPanel
              summary={singleSummary}
              activeVersion={activeVersion}
              onOpenInEditor={() =>
                void restoreFromVersion(singleSummary.version, "draft")
              }
              onPublishRestore={() =>
                void restoreFromVersion(singleSummary.version, "publish")
              }
            />
          )}

          {loadingSingle || loadingList ? (
            <CanvasSkeleton />
          ) : singleFlowchart?.reactflow_json ? (
            <VersionDiffCanvas
              json={singleFlowchart.reactflow_json}
              diffHighlight={new Map()}
              label={singleMeta ?? "Versão selecionada"}
            />
          ) : (
            <CanvasSkeleton />
          )}
        </div>
      )}

      {panelMode === "compare" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end gap-4">
            <div className="flex min-w-[200px] flex-col gap-1.5">
              <Label htmlFor="version-diff-a">Versão A</Label>
              <select
                id="version-diff-a"
                className="h-9 rounded-md border border-white/10 bg-foursys-surface-2 px-2 text-sm"
                value={versionA ?? ""}
                onChange={(e) => handleVersionAChange(e.target.value)}
                disabled={loadingList || !canCompare}
              >
                {versions.map((v) => (
                  <option key={v.version} value={v.version}>
                    {formatVersionOption(v)}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex min-w-[200px] flex-col gap-1.5">
              <Label htmlFor="version-diff-b">Versão B</Label>
              <select
                id="version-diff-b"
                className="h-9 rounded-md border border-white/10 bg-foursys-surface-2 px-2 text-sm"
                value={versionB ?? ""}
                onChange={(e) => handleVersionBChange(e.target.value)}
                disabled={loadingList || !canCompare}
              >
                {versions.map((v) => (
                  <option key={v.version} value={v.version}>
                    {formatVersionOption(v)}
                  </option>
                ))}
              </select>
            </div>

            <label className="flex cursor-pointer items-center gap-2 pb-1 text-sm text-foursys-text-muted">
              <input
                type="checkbox"
                checked={includeLayoutChanges}
                onChange={(e) => setIncludeLayoutChanges(e.target.checked)}
                className="rounded border-white/20"
              />
              Mostrar mudanças de layout
            </label>
          </div>

          {(summaryA || summaryB) && (
            <div className="grid w-full grid-cols-1 gap-3 lg:grid-cols-2">
              {summaryA && (
                <VersionMetadataPanel
                  summary={summaryA}
                  activeVersion={activeVersion}
                  onOpenInEditor={() =>
                    void restoreFromVersion(summaryA.version, "draft")
                  }
                  onPublishRestore={() =>
                    void restoreFromVersion(summaryA.version, "publish")
                  }
                />
              )}
              {summaryB && (
                <VersionMetadataPanel
                  summary={summaryB}
                  activeVersion={activeVersion}
                  onOpenInEditor={() =>
                    void restoreFromVersion(summaryB.version, "draft")
                  }
                  onPublishRestore={() =>
                    void restoreFromVersion(summaryB.version, "publish")
                  }
                />
              )}
            </div>
          )}

          {identical && (
            <p className="rounded-md border border-blue-500/30 bg-blue-950/20 px-3 py-2 text-sm text-blue-200">
              Nenhuma diferença semântica entre as versões selecionadas
            </p>
          )}

          <div className="grid w-full grid-cols-1 gap-4 lg:grid-cols-2">
            {loadingCompare || loadingList ? (
              <>
                <CanvasSkeleton />
                <CanvasSkeleton />
              </>
            ) : (
              <>
                {flowchartA?.reactflow_json ? (
                  <VersionDiffCanvas
                    json={flowchartA.reactflow_json}
                    diffHighlight={mapA}
                    label={labelA}
                  />
                ) : (
                  <CanvasSkeleton />
                )}
                {flowchartB?.reactflow_json ? (
                  <VersionDiffCanvas
                    json={flowchartB.reactflow_json}
                    diffHighlight={mapB}
                    label={labelB}
                  />
                ) : (
                  <CanvasSkeleton />
                )}
              </>
            )}
          </div>

          <details
            className="rounded-md border border-white/10 bg-foursys-surface-2/50 px-4 py-3"
            open
          >
            <summary className="cursor-pointer text-sm font-medium text-foursys-text">
              Lista de alterações ({changeItems.length})
            </summary>
            {changeItems.length === 0 ? (
              <p className="mt-2 text-sm text-foursys-text-muted">
                Nenhuma alteração detectada.
              </p>
            ) : (
              <ul
                className="mt-3 space-y-1.5 text-sm"
                aria-label="Alterações entre versões"
              >
                {changeItems.map((item) => (
                  <li key={item.key} className="flex items-start gap-2">
                    {item.kind === "removed" ? (
                      <Minus
                        className="mt-0.5 h-4 w-4 shrink-0 text-red-400"
                        aria-hidden
                      />
                    ) : (
                      <Plus
                        className={`mt-0.5 h-4 w-4 shrink-0 ${
                          item.kind === "added"
                            ? "text-green-400"
                            : "text-amber-400"
                        }`}
                        aria-hidden
                      />
                    )}
                    <span>{item.text}</span>
                  </li>
                ))}
              </ul>
            )}
          </details>
        </div>
      )}
    </div>
  );
}
