"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Loader2,
  AlertCircle,
  ZoomIn,
  ZoomOut,
  Maximize2,
  LocateFixed,
} from "lucide-react";

interface Props {
  definition: string;
  /** Exposto via callback para o ExportMenu reaproveitar o SVG já renderizado. */
  onSvgReady?: (svg: string) => void;
  height?: number;
}

interface Transform {
  x: number;
  y: number;
  scale: number;
}

const INITIAL_TRANSFORM: Transform = { x: 0, y: 0, scale: 1 };
const MIN_SCALE = 0.2;
/**
 * Zoom máximo "quase infinito" — estilo Google Fotos. Permite chegar
 * praticamente no nível do pixel para inspecionar detalhes.
 */
const MAX_SCALE = 50;
const WHEEL_ZOOM_STEP = 0.18;
const BUTTON_ZOOM_STEP = 0.35;
const FIT_PADDING = 0.95;
/**
 * Zoom inicial mínimo. Mesmo que o fluxograma seja muito largo e o fit-to-screen
 * resulte em zoom pequeno, garantimos textos claramente legíveis logo de cara.
 * O usuário usa pan horizontal para ver o resto.
 */
const MIN_INITIAL_SCALE = 2.5;

function clampScale(s: number) {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, s));
}

/** Aguarda dois frames de animação para garantir que o layout/measure terminou. */
function nextTwoFrames(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => resolve());
    });
  });
}

/**
 * Render client-side do Mermaid com pan/zoom interativo e fundo blueprint.
 *
 * Interatividade:
 *  - Arrastar com o mouse para pan
 *  - Scroll para zoom (em torno do cursor) — bloqueia scroll da página
 *  - Botões overlay: zoom in/out, centralizar (mantém zoom), ajustar à tela
 *  - O fluxo inicia centralizado em pelo menos 150% para garantir legibilidade
 */
export function MermaidCanvas({
  definition,
  onSvgReady,
  height = 520,
}: Props) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const renderIdRef = useRef(0);
  const panOriginRef = useRef<{
    x: number;
    y: number;
    tx: number;
    ty: number;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [transform, setTransform] = useState<Transform>(INITIAL_TRANSFORM);
  const [isPanning, setIsPanning] = useState(false);

  /**
   * Mede o tamanho real renderizado do SVG, em pixels, ignorando o transform
   * atual do wrapper. Não usa viewBox porque ele está em unidades internas
   * (que NÃO batem com os pixels finais no Mermaid v11).
   */
  const measureSvg = useCallback((): { sw: number; sh: number } | null => {
    const svgEl = svgRef.current;
    const parent = contentRef.current;
    if (!svgEl || !parent) return null;

    const previousTransform = parent.style.transform;
    parent.style.transform = "translate(0px, 0px) scale(1)";
    const rect = svgEl.getBoundingClientRect();
    parent.style.transform = previousTransform;

    if (!rect.width || !rect.height) {
      const vb = svgEl.viewBox?.baseVal;
      if (vb && vb.width > 0 && vb.height > 0) {
        return { sw: vb.width, sh: vb.height };
      }
      return null;
    }
    return { sw: rect.width, sh: rect.height };
  }, []);

  /** Calcula transform que enquadra o SVG, com zoom mínimo legível. */
  const computeFit = useCallback((): Transform => {
    const viewport = viewportRef.current;
    if (!viewport) return INITIAL_TRANSFORM;

    const vw = viewport.clientWidth;
    const vh = viewport.clientHeight;
    if (!vw || !vh) return INITIAL_TRANSFORM;

    const measured = measureSvg();
    if (!measured) return INITIAL_TRANSFORM;
    const { sw, sh } = measured;

    const fitScale = Math.min(vw / sw, vh / sh) * FIT_PADDING;
    const scale = clampScale(
      fitScale < 1 ? fitScale : Math.max(fitScale, MIN_INITIAL_SCALE)
    );
    const x = (vw - sw * scale) / 2;
    const y = (vh - sh * scale) / 2;
    return { x, y, scale };
  }, [measureSvg]);

  /** Centraliza o SVG na viewport, mantendo o zoom atual. */
  const centerContent = useCallback(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const measured = measureSvg();
    if (!measured) return;
    const { sw, sh } = measured;
    const vw = viewport.clientWidth;
    const vh = viewport.clientHeight;

    setTransform((prev) => ({
      x: (vw - sw * prev.scale) / 2,
      y: (vh - sh * prev.scale) / 2,
      scale: prev.scale,
    }));
  }, [measureSvg]);

  useEffect(() => {
    let cancelled = false;
    const id = ++renderIdRef.current;

    async function render() {
      setLoading(true);
      setError(null);
      try {
        const mermaid = (await import("mermaid")).default;
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: "strict",
          theme: "dark",
          flowchart: {
            htmlLabels: false,
            curve: "basis",
            padding: 12,
          },
          themeVariables: {
            background: "transparent",
            primaryColor: "#1f2937",
            primaryTextColor: "#e5e7eb",
            primaryBorderColor: "#3b82f6",
            lineColor: "#94a3b8",
            secondaryColor: "#374151",
            tertiaryColor: "#111827",
          },
        });

        const renderId = `flowchart-svg-${id}`;
        const { svg } = await mermaid.render(renderId, definition);

        if (cancelled || renderIdRef.current !== id) return;

        if (contentRef.current) {
          contentRef.current.innerHTML = svg;
          const svgEl = contentRef.current.querySelector(
            "svg"
          ) as SVGSVGElement | null;
          svgRef.current = svgEl;
          if (svgEl) {
            svgEl.style.maxWidth = "none";
            svgEl.style.display = "block";
          }
        }

        // Aguarda DOIS frames para o Mermaid v11 terminar o layout do SVG
        // antes de medir (um frame só às vezes retorna dimensões 0).
        await nextTwoFrames();
        if (cancelled) return;
        setTransform(computeFit());

        onSvgReady?.(svg);
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : String(err);
        setError(msg);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void render();

    return () => {
      cancelled = true;
    };
  }, [definition, onSvgReady, computeFit]);

  const zoomBy = useCallback((delta: number) => {
    setTransform((prev) => {
      const nextScale = clampScale(prev.scale + delta);
      if (nextScale === prev.scale) return prev;
      const ratio = nextScale / prev.scale;
      const viewport = viewportRef.current;
      const cx = viewport ? viewport.clientWidth / 2 : 0;
      const cy = viewport ? viewport.clientHeight / 2 : 0;
      const nextX = cx - (cx - prev.x) * ratio;
      const nextY = cy - (cy - prev.y) * ratio;
      return { x: nextX, y: nextY, scale: nextScale };
    });
  }, []);

  const fitToScreen = useCallback(() => {
    setTransform(computeFit());
  }, [computeFit]);

  /**
   * Listener nativo de wheel com { passive: false } para que preventDefault()
   * funcione e a página não role junto. React's onWheel é passivo por default.
   */
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    const handler = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const cursorX = e.clientX - rect.left;
      const cursorY = e.clientY - rect.top;

      setTransform((prev) => {
        const direction = e.deltaY > 0 ? -1 : 1;
        const nextScale = clampScale(
          prev.scale + direction * WHEEL_ZOOM_STEP * prev.scale
        );
        if (nextScale === prev.scale) return prev;
        const ratio = nextScale / prev.scale;
        const nextX = cursorX - (cursorX - prev.x) * ratio;
        const nextY = cursorY - (cursorY - prev.y) * ratio;
        return { x: nextX, y: nextY, scale: nextScale };
      });
    };

    el.addEventListener("wheel", handler, { passive: false });
    return () => el.removeEventListener("wheel", handler);
  }, []);

  const handleMouseDown = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    panOriginRef.current = {
      x: e.clientX,
      y: e.clientY,
      tx: transform.x,
      ty: transform.y,
    };
    setIsPanning(true);
  };

  useEffect(() => {
    if (!isPanning) return;

    const handleMove = (e: MouseEvent) => {
      const origin = panOriginRef.current;
      if (!origin) return;
      setTransform((prev) => ({
        ...prev,
        x: origin.tx + (e.clientX - origin.x),
        y: origin.ty + (e.clientY - origin.y),
      }));
    };

    const handleUp = () => {
      panOriginRef.current = null;
      setIsPanning(false);
    };

    window.addEventListener("mousemove", handleMove);
    window.addEventListener("mouseup", handleUp);
    return () => {
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mouseup", handleUp);
    };
  }, [isPanning]);

  return (
    <Card className="overflow-hidden">
      <div
        ref={viewportRef}
        className="relative overflow-hidden select-none"
        style={{
          height,
          backgroundColor: "#0d1b2a",
          backgroundImage:
            "radial-gradient(circle, rgba(59, 130, 246, 0.35) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
          cursor: isPanning ? "grabbing" : "grab",
          touchAction: "none",
          overscrollBehavior: "contain",
        }}
        onMouseDown={handleMouseDown}
      >
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center gap-2 text-sm text-foursys-text-muted bg-foursys-surface/40 z-10">
            <Loader2 className="h-4 w-4 animate-spin" />
            Renderizando…
          </div>
        )}
        {error && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-sm text-foursys-danger bg-foursys-surface/60 z-10">
            <AlertCircle className="h-5 w-5" />
            <p className="text-center">Falha ao renderizar Mermaid:</p>
            <pre className="text-xs whitespace-pre-wrap text-foursys-text-muted max-w-full overflow-auto">
              {error}
            </pre>
          </div>
        )}

        <div
          ref={contentRef}
          className="absolute top-0 left-0"
          style={{
            transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})`,
            transformOrigin: "0 0",
            pointerEvents: "none",
            width: "max-content",
            height: "max-content",
          }}
        />

        {!loading && !error && (
          <div className="absolute bottom-3 right-3 flex flex-col gap-1 z-20">
            <Button
              type="button"
              size="icon"
              variant="outline"
              className="h-8 w-8 bg-foursys-surface/80 backdrop-blur"
              onClick={() => zoomBy(BUTTON_ZOOM_STEP)}
              aria-label="Zoom in"
              title="Aproximar"
            >
              <ZoomIn className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              size="icon"
              variant="outline"
              className="h-8 w-8 bg-foursys-surface/80 backdrop-blur"
              onClick={() => zoomBy(-BUTTON_ZOOM_STEP)}
              aria-label="Zoom out"
              title="Afastar"
            >
              <ZoomOut className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              size="icon"
              variant="outline"
              className="h-8 w-8 bg-foursys-surface/80 backdrop-blur"
              onClick={centerContent}
              aria-label="Centralizar"
              title="Centralizar (mantém zoom)"
            >
              <LocateFixed className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              size="icon"
              variant="outline"
              className="h-8 w-8 bg-foursys-surface/80 backdrop-blur"
              onClick={fitToScreen}
              aria-label="Ajustar à tela"
              title="Ajustar à tela"
            >
              <Maximize2 className="h-4 w-4" />
            </Button>
          </div>
        )}

        {!loading && !error && (
          <div className="absolute bottom-3 left-3 text-[10px] text-foursys-text-muted bg-foursys-surface/70 backdrop-blur px-2 py-1 rounded z-20">
            {Math.round(transform.scale * 100)}%
          </div>
        )}
      </div>
    </Card>
  );
}
