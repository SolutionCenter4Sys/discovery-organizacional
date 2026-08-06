import { describe, expect, it } from "vitest";
import { detectImportFormat } from "./detect-format";

describe("detectImportFormat", () => {
  const cases = [
    {
      name: "D-01: PDF por MIME → visual/pdf",
      buffer: Buffer.from("%PDF-1.4"),
      mimeType: "application/pdf",
      fileName: "fluxo.pdf",
      expected: { pipeline: "visual", visualKind: "pdf" },
    },
    {
      name: "D-01 extensão: .pdf com MIME vazio → visual/pdf",
      buffer: Buffer.from("%PDF-1.4"),
      mimeType: "",
      fileName: "documento.pdf",
      expected: { pipeline: "visual", visualKind: "pdf" },
    },
    {
      name: "D-02: PNG → visual/raster",
      buffer: Buffer.from("fake-png"),
      mimeType: "image/png",
      fileName: "fluxo.png",
      expected: { pipeline: "visual", visualKind: "raster" },
    },
    {
      name: "D-02: JPEG → visual/raster",
      buffer: Buffer.from("fake-jpg"),
      mimeType: "image/jpeg",
      fileName: "fluxo.jpg",
      expected: { pipeline: "visual", visualKind: "raster" },
    },
    {
      name: "D-02: JPG alias → visual/raster",
      buffer: Buffer.from("fake-jpg"),
      mimeType: "image/jpg",
      fileName: "fluxo.jpg",
      expected: { pipeline: "visual", visualKind: "raster" },
    },
    {
      name: "D-02: WEBP → visual/raster",
      buffer: Buffer.from("fake-webp"),
      mimeType: "image/webp",
      fileName: "fluxo.webp",
      expected: { pipeline: "visual", visualKind: "raster" },
    },
    {
      name: "D-03: SVG por MIME → visual/svg",
      buffer: Buffer.from("<svg></svg>"),
      mimeType: "image/svg+xml",
      fileName: "fluxo.svg",
      expected: { pipeline: "visual", visualKind: "svg" },
    },
    {
      name: "D-03 defesa: extensão .svg com MIME desconhecido → visual/svg",
      buffer: Buffer.from("<svg></svg>"),
      mimeType: "application/octet-stream",
      fileName: "fluxo.svg",
      expected: { pipeline: "visual", visualKind: "svg" },
    },
    {
      name: "D-04: TXT Mermaid flowchart LR → visual/mermaid-text",
      buffer: Buffer.from("flowchart LR\n  A[Início] --> B[Fim]"),
      mimeType: "text/plain",
      fileName: "fluxo.txt",
      expected: { pipeline: "visual", visualKind: "mermaid-text" },
    },
    {
      name: "D-05: TXT prosaico → semantic/prose",
      buffer: Buffer.from("O processo começa quando o cliente envia o pedido."),
      mimeType: "text/plain",
      fileName: "descricao.txt",
      expected: { pipeline: "semantic", semanticKind: "prose" },
    },
    {
      name: "D-06: BPMN XML em TXT → semantic/bpmn_xml",
      buffer: Buffer.from(
        '<?xml version="1.0"?><definitions xmlns="http://www.omg.org/spec/BPMN/20100524/MODEL"></definitions>'
      ),
      mimeType: "text/plain",
      fileName: "processo.txt",
      expected: { pipeline: "semantic", semanticKind: "bpmn_xml" },
    },
    {
      name: "D-06: draw.io XML → semantic/drawio_xml",
      buffer: Buffer.from('<mxGraphModel><root><mxCell id="0"/></root></mxGraphModel>'),
      mimeType: "text/plain",
      fileName: "diagrama.txt",
      expected: { pipeline: "semantic", semanticKind: "drawio_xml" },
    },
    {
      name: "D-06: lista numerada → semantic/numbered_steps",
      buffer: Buffer.from("1. Receber pedido\n2. Validar dados\n3. Emitir nota\n4. Enviar confirmação"),
      mimeType: "text/plain",
      fileName: "etapas.txt",
      expected: { pipeline: "semantic", semanticKind: "numbered_steps" },
    },
    {
      name: "MIME desconhecido sem extensão reconhecível → semantic/prose (default)",
      buffer: Buffer.from("conteúdo opaco"),
      mimeType: "application/octet-stream",
      fileName: "arquivo.bin",
      expected: { pipeline: "semantic", semanticKind: "prose" },
    },
  ] as const;

  it.each(cases)("$name", ({ buffer, mimeType, fileName, expected }) => {
    expect(detectImportFormat(buffer, mimeType, fileName)).toEqual(expected);
  });

  it("TXT por extensão .txt sem MIME text/plain ainda analisa conteúdo", () => {
    const buffer = Buffer.from("flowchart LR\n  X --> Y");
    expect(detectImportFormat(buffer, "application/octet-stream", "fluxo.txt")).toEqual({
      pipeline: "visual",
      visualKind: "mermaid-text",
    });
  });

  it("normaliza MIME com espaços e maiúsculas", () => {
    expect(
      detectImportFormat(Buffer.from("x"), "  APPLICATION/PDF  ", "a.pdf")
    ).toEqual({ pipeline: "visual", visualKind: "pdf" });
  });
});
