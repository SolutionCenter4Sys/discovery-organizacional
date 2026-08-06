"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Download,
  Loader2,
  FileCode,
  FileImage,
  FileText,
  FileJson,
  FileText as FileTextIcon,
} from "lucide-react";
import {
  captureFlowchartPng,
  captureFlowchartSvg,
} from "@/lib/flowchart/export-flow-image";
import { toast } from "sonner";
import type { ReactFlowJson } from "@/types";

interface Props {
  processId: string;
  version: number;
  /**
   * JSON do React Flow para export client-side (PNG/SVG/JSON/PDF).
   * Quando ausente, esses formatos ficam desabilitados.
   */
  reactflowJson: ReactFlowJson | null;
  /** Mermaid já persistido — usado como fallback no export server-side. */
  mermaid: string | null;
}

type Format = "mmd" | "md" | "svg" | "png" | "json" | "pdf";

/**
 * Exportação multi-formato.
 *  - mmd / md: server-side via /flowchart/export?format=...
 *  - json: download direto do reactflow_json
 *  - svg / png / pdf: client-side via html-to-image no `.react-flow` (nós + arestas)
 */
export function ExportMenu({
  processId,
  version,
  reactflowJson,
  mermaid,
}: Props) {
  const [downloading, setDownloading] = useState<Format | null>(null);

  async function downloadFromServer(format: "mmd" | "md") {
    setDownloading(format);
    try {
      const res = await fetch(
        `/api/processes/${processId}/flowchart/export?format=${format}`,
        { credentials: "include" }
      );
      if (!res.ok) throw new Error(`Falha (${res.status})`);
      const blob = await res.blob();
      triggerDownload(
        blob,
        `flowchart-${processId}-v${version}.${format === "mmd" ? "mmd" : "md"}`
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Falha ao exportar arquivo"
      );
    } finally {
      setDownloading(null);
    }
  }

  function downloadJson() {
    if (!reactflowJson) return;
    setDownloading("json");
    try {
      const blob = new Blob([JSON.stringify(reactflowJson, null, 2)], {
        type: "application/json;charset=utf-8",
      });
      triggerDownload(blob, `flowchart-${processId}-v${version}.json`);
    } finally {
      setDownloading(null);
    }
  }

  async function downloadImage(format: "png" | "svg" | "pdf") {
    setDownloading(format);
    try {
      if (format === "svg") {
        const { blob } = await captureFlowchartSvg(reactflowJson);
        triggerDownload(blob, `flowchart-${processId}-v${version}.svg`);
        return;
      }

      const { blob: pngBlob, width, height } = await captureFlowchartPng(
        reactflowJson
      );

      if (format === "png") {
        triggerDownload(pngBlob, `flowchart-${processId}-v${version}.png`);
        return;
      }

      const { jsPDF } = await import("jspdf");
      const pngDataUri = await blobToDataUri(pngBlob);
      const pdf = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const imgRatio = width / height;
      let drawW = pageWidth - 40;
      let drawH = drawW / imgRatio;
      if (drawH > pageHeight - 40) {
        drawH = pageHeight - 40;
        drawW = drawH * imgRatio;
      }
      pdf.addImage(
        pngDataUri,
        "PNG",
        (pageWidth - drawW) / 2,
        (pageHeight - drawH) / 2,
        drawW,
        drawH
      );
      const pdfBlob = pdf.output("blob");
      triggerDownload(pdfBlob, `flowchart-${processId}-v${version}.pdf`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Falha ao exportar imagem"
      );
    } finally {
      setDownloading(null);
    }
  }

  const canExportImage = Boolean(reactflowJson);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="outline" size="sm" disabled={downloading !== null}>
            {downloading ? (
              <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5 mr-1" />
            )}
            Exportar
          </Button>
        }
      />
      <DropdownMenuContent align="end" sideOffset={4}>
        <DropdownMenuItem
          onClick={() => void downloadImage("png")}
          disabled={!canExportImage}
        >
          <FileImage className="h-3.5 w-3.5" />
          PNG
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => void downloadImage("svg")}
          disabled={!canExportImage}
        >
          <FileImage className="h-3.5 w-3.5" />
          SVG
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => void downloadImage("pdf")}
          disabled={!canExportImage}
        >
          <FileTextIcon className="h-3.5 w-3.5" />
          PDF
        </DropdownMenuItem>
        <DropdownMenuItem onClick={downloadJson} disabled={!reactflowJson}>
          <FileJson className="h-3.5 w-3.5" />
          JSON (React Flow)
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => void downloadFromServer("mmd")}
          disabled={!mermaid}
        >
          <FileCode className="h-3.5 w-3.5" />
          Mermaid (.mmd)
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => void downloadFromServer("md")}
          disabled={!mermaid}
        >
          <FileText className="h-3.5 w-3.5" />
          Markdown (.md)
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function triggerDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function blobToDataUri(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error("Falha ao ler blob"));
    reader.readAsDataURL(blob);
  });
}
