---
spike: 001
name: pdfjs-operator-probe
type: standard
validates: "Given PDF vetorial Skia/jsPDF, when pdfjs getOperatorList+getTextContent in Node 20, then paths and text are extractable with coordinates"
verdict: VALIDATED
related: [003]
tags: [pdfjs, feasibility, node]
---

# Spike 001: PDF.js Operator Probe

## What This Validates

Given um PDF vetorial (Skia/HeadlessChrome ou jsPDF sintético), when `pdfjs-dist` roda em Node com `getOperatorList()` + `getTextContent()`, then operadores geométricos e texto posicionado são acessíveis sem rasterização.

## Research

| Approach | Tool | Pros | Cons | Status |
|----------|------|------|------|--------|
| Nativo JS | `pdfjs-dist@4.10` | Sem binário externo, roda em Node/Docker | Formato `constructPath` diferente do PDF spec cru; precisa `disableFontFace` | **Escolhido** |
| pdf-parse | texto only | Já no projeto | Não expõe geometria | Descartado |
| MuPDF/poppler | PDF→SVG | SVG intermediário | Binário no Docker | Adiado |

**Gotcha crítico:** em pdfjs 4.x, `constructPath` args vêm como `[[opCodes], [coords], [bbox]]` — não como array flat. Retângulos Skia/jsPDF usam `[[19], [x,y,w,h negativo], [x1,y1,x2,y2]]`.

## How to Run

```bash
node .planning/spikes/001-pdfjs-operator-probe/probe.mjs
node .planning/spikes/001-pdfjs-operator-probe/probe.mjs "C:\caminho\seu-miro.pdf"
```

## What to Expect

- `probe-report.json` com contagem de operadores (`constructPath`, `stroke`, `showText`)
- `feasibility.hasConstructPath: true` e `hasText: true` em PDFs vetoriais Miro/Skia
- PDF sintético gerado automaticamente se nenhum path for passado

## Investigation Trail

1. Instalado `pdfjs-dist@4.10.38` como devDependency
2. Probe inicial assumiu args flat — amostras de path vieram vazias
3. Debug revelou estrutura multi-chunk do pdfjs 4.x
4. Confirmado: retângulos = `constructPath` + `fillStroke`; linhas = `constructPath` + `stroke`

## Results

**VALIDATED** — pdfjs-dist funciona em Node 20 sem canvas/DOM para `getOperatorList`. Texto extraível (com warning de `standardFontDataUrl` — resolver no build com path para `standard_fonts/`). Producer Skia e jsPDF produzem `constructPath` parseável após adaptação do parser.
