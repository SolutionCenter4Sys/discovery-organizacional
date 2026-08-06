"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Maximize2, Download, Loader2 } from "lucide-react";
import { flowToMarkmap } from "@/lib/flowchart/flow-to-markmap";
import type { ReactFlowJson } from "@/types";

interface Props {
  json: ReactFlowJson;
  title?: string;
}

/**
 * Visualização em mapa mental (Feature 02.05).
 *
 * - Converte `ReactFlowJson` em Markdown hierárquico via `flowToMarkmap`.
 * - Renderiza com `markmap-view`. Import dinâmico para manter o bundle inicial
 *   leve (a lib só carrega quando o usuário troca para esta visualização).
 * - Botão "Ajustar" centraliza, "Baixar SVG" exporta o conteúdo atual.
 *
 * Edição é read-only — feedback consistente com o DoD da F8.
 */
export function MindmapView({ json, title }: Props) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  // Tipo dinâmico via `unknown` — evita importar a classe no bundle inicial.
  const mmRef = useRef<{
    fit: () => Promise<void>;
    destroy: () => void;
    svg: { node: () => SVGSVGElement | null };
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const markdown = useMemo(
    () => flowToMarkmap(json, { title: title ?? "Mapa mental" }),
    [json, title]
  );

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    (async () => {
      try {
        const [{ Transformer }, { Markmap }] = await Promise.all([
          import("markmap-lib"),
          import("markmap-view"),
        ]);

        if (cancelled || !svgRef.current) return;

        const transformer = new Transformer();
        const { root } = transformer.transform(markdown);

        if (mmRef.current) {
          mmRef.current.destroy();
          mmRef.current = null;
        }

        const mm = Markmap.create(
          svgRef.current,
          {
            autoFit: true,
            duration: 250,
            pan: true,
            zoom: true,
            initialExpandLevel: -1,
          },
          root
        );
        mmRef.current = mm as unknown as typeof mmRef.current;
        await mm.fit();
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : String(e));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      if (mmRef.current) {
        mmRef.current.destroy();
        mmRef.current = null;
      }
    };
  }, [markdown]);

  const handleFit = async () => {
    if (mmRef.current) await mmRef.current.fit();
  };

  const handleDownload = () => {
    if (!svgRef.current) return;
    const clone = svgRef.current.cloneNode(true) as SVGSVGElement;
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    const xml = new XMLSerializer().serializeToString(clone);
    const blob = new Blob([xml], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "mapa-mental.svg";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Card>
      <CardContent className="p-0 relative">
        <div className="flex items-center justify-end gap-2 px-3 py-2 border-b border-foursys-border">
          <Button size="sm" variant="ghost" onClick={handleFit} title="Ajustar à viewport">
            <Maximize2 className="h-3.5 w-3.5 mr-1" />
            Ajustar
          </Button>
          <Button size="sm" variant="ghost" onClick={handleDownload} title="Baixar SVG">
            <Download className="h-3.5 w-3.5 mr-1" />
            SVG
          </Button>
        </div>
        <div className="relative" style={{ height: 560 }}>
          {loading && (
            <div className="absolute inset-0 flex items-center justify-center gap-2 text-xs text-foursys-text-muted">
              <Loader2 className="h-4 w-4 animate-spin" />
              Renderizando mapa mental…
            </div>
          )}
          {error && (
            <div className="absolute inset-0 flex items-center justify-center p-4 text-xs text-destructive">
              Falha ao renderizar: {error}
            </div>
          )}
          <svg ref={svgRef} className="w-full h-full" />
        </div>
      </CardContent>
    </Card>
  );
}
