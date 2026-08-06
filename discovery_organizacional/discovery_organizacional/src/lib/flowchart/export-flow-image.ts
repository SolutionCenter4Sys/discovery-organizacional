import { getNodesBounds, getViewportForBounds } from "@xyflow/react";
import { toPng, toSvg } from "html-to-image";
import { nodeSizeFallback } from "@/lib/flowchart/node-size-fallback";
import type { ReactFlowJson } from "@/types";

const DEFAULT_IMAGE_WIDTH = 2400;
const DEFAULT_IMAGE_HEIGHT = 1600;
const DEFAULT_PADDING = 0.12;

function findFlowRoot(): HTMLElement {
  const flowRoot = document.querySelector(".react-flow");
  if (!(flowRoot instanceof HTMLElement)) {
    throw new Error("Editor não está visível na tela.");
  }
  return flowRoot;
}

function findViewport(flowRoot: HTMLElement): HTMLElement {
  const viewport = flowRoot.querySelector(".react-flow__viewport");
  if (!(viewport instanceof HTMLElement)) {
    throw new Error("Editor não está visível na tela.");
  }
  return viewport;
}

function shouldIncludeExportNode(node: Node): boolean {
  if (!(node instanceof HTMLElement)) return true;
  if (node.classList.contains("react-flow__minimap")) return false;
  if (node.classList.contains("react-flow__controls")) return false;
  if (node.classList.contains("react-flow__panel")) return false;
  if (node.classList.contains("react-flow__background")) return false;
  return true;
}

function toBoundsNodes(json: ReactFlowJson) {
  return json.nodes
    .filter((node) => node.type !== "lane")
    .map((node) => {
      const fallback = nodeSizeFallback(node.type);
      return {
        id: node.id,
        position: node.position,
        width: node.width ?? fallback.width,
        height: node.height ?? fallback.height,
        data: node.data as unknown as Record<string, unknown>,
      };
    });
}

function resolveCanvasBackground(flowRoot: HTMLElement): string {
  const bg = getComputedStyle(flowRoot).backgroundColor;
  if (bg && bg !== "rgba(0, 0, 0, 0)" && bg !== "transparent") {
    return bg;
  }
  return "#0d1b2a";
}

async function withFitViewport<T>(
  flowRoot: HTMLElement,
  json: ReactFlowJson | null | undefined,
  run: (width: number, height: number) => Promise<T>
): Promise<T> {
  const viewport = findViewport(flowRoot);
  const previousTransform = viewport.style.transform;
  const previousWidth = flowRoot.style.width;
  const previousHeight = flowRoot.style.height;

  const imageWidth = DEFAULT_IMAGE_WIDTH;
  const imageHeight = DEFAULT_IMAGE_HEIGHT;

  flowRoot.style.width = `${imageWidth}px`;
  flowRoot.style.height = `${imageHeight}px`;

  if (json && json.nodes.length > 0) {
    const bounds = getNodesBounds(toBoundsNodes(json));
    const fitted = getViewportForBounds(
      bounds,
      imageWidth,
      imageHeight,
      0.25,
      2,
      DEFAULT_PADDING
    );
    viewport.style.transform = `translate(${fitted.x}px, ${fitted.y}px) scale(${fitted.zoom})`;
  }

  try {
    return await run(imageWidth, imageHeight);
  } finally {
    viewport.style.transform = previousTransform;
    flowRoot.style.width = previousWidth;
    flowRoot.style.height = previousHeight;
  }
}

export async function captureFlowchartPng(
  json?: ReactFlowJson | null
): Promise<{ blob: Blob; width: number; height: number }> {
  const flowRoot = findFlowRoot();
  const backgroundColor = resolveCanvasBackground(flowRoot);

  return withFitViewport(flowRoot, json, async (width, height) => {
    const dataUrl = await toPng(flowRoot, {
      backgroundColor,
      cacheBust: true,
      width,
      height,
      filter: shouldIncludeExportNode,
    });
    const blob = await fetch(dataUrl).then((res) => res.blob());
    return { blob, width, height };
  });
}

export async function captureFlowchartSvg(
  json?: ReactFlowJson | null
): Promise<{ blob: Blob; width: number; height: number }> {
  const flowRoot = findFlowRoot();
  const backgroundColor = resolveCanvasBackground(flowRoot);

  return withFitViewport(flowRoot, json, async (width, height) => {
    const dataUrl = await toSvg(flowRoot, {
      backgroundColor,
      cacheBust: true,
      width,
      height,
      filter: shouldIncludeExportNode,
    });
    const blob = new Blob([dataUrl], { type: "image/svg+xml;charset=utf-8" });
    return { blob, width, height };
  });
}
