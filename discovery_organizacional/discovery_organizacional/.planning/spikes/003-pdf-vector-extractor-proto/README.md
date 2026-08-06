---
spike: 003
name: pdf-vector-extractor-proto
type: standard
validates: "Given vector PDF with noise (comments, text boxes), when hybrid extractor runs, then ImportGraph preserves flow topology and filters orphan annotations"
verdict: INVALIDATED
related: [001, 002]
tags: [e2e, fidelity, noise-filter, pdf]
---

# Spike 003: PDF Vector Extractor (Protótipo)

## What This Validates

Given PDF vetorial com fluxo + comentário órfão, when `extractPdfVectorGraph()` roda, then produz `ImportGraph` com nós conectados, arestas snapadas, comentários filtrados, labels opcionais (condições vazias OK).

## How to Run

```bash
# PDF sintético (auto)
npx tsx .planning/spikes/003-pdf-vector-extractor-proto/run.mjs

# Seu PDF Miro/Skia
npx tsx .planning/spikes/003-pdf-vector-extractor-proto/run.mjs "C:\caminho\fluxo.pdf"

# Lote — coloque PDFs em .planning/spikes/fixtures/pdfs/
npx tsx .planning/spikes/003-pdf-vector-extractor-proto/batch.mjs

# Testes
npx vitest run .planning/spikes/003-pdf-vector-extractor-proto --testTimeout=60000
```

Abrir `compare-viewer.html` no browser após `run.mjs`.

## What to Expect (PDF sintético)

- 3 nós retângulo (fluxo A→B→C)
- 2 arestas
- 1 comentário órfão removido (`warnings: "Ruído filtrado..."`)
- Label vazio aceito em nó sem texto casado

## Observability

- `extract-report.json` — grafo + debug counts
- `batch-reports/summary.json` — comparação multi-PDF

## Investigation Trail

1. Protótipo híbrido espelhando `svg-hybrid.ts` (vetor → confiança → fallback visão futuro)
2. Parser `constructPath` corrigido para pdfjs 4.x multi-chunk
3. `filterMainFlowComponent()` remove caixas de comentário não conectadas ao componente principal
4. Snap de linhas para bbox de nós (tolerância 4% da diagonal da página)
5. **Pendente:** validação em PDFs Skia/Miro reais do usuário — losangos bezier, múltiplos finais, setas complexas

## Results

**INVALIDATED em PDFs Miro/Skia reais** — funciona no PDF sintético jsPDF, falha nos 4 fluxogramas ORG testados.

### PDFs testados (2026-06-22)

| Arquivo | Textos | Paths bezier (cards) | Linhas | Nós extraídos | Resultado |
|---------|--------|----------------------|--------|---------------|-----------|
| 003 Negócios 1.pdf | 147 | 23 | 64 | **2** | Só "Documento Interno" + 1 label |
| 003 Negócios (1).pdf | 219 | 24 | 139 | **2** | 13 rects detectados, 11 órfãos filtrados |
| 004 Solution Center (1).pdf | **907** | **143** | 241 | **2** | Fluxo imenso → lixo |
| 009 Delivery (1).pdf | 172 | 13 | 127 | **2** | Idem |

### Causa raiz

1. **Cards Miro = bezier paths** (`moveTo + curveTo×N + closePath`), não retângulos `rect19`. O protótipo só entende `[[19],[x,y,w,h]]` (formato jsPDF).
2. **`rect19` nos PDFs Skia** = frames de página/clipping (coords gigantes 2366×804), não widgets do fluxo.
3. **CTM/transform** — paths bezier ficam em espaço local (ex.: 1.2×1.2 unidades) com `transform` antes do draw; parser ignora matriz.
4. **241 linhas** existem no Solution Center mas snap falha porque nós reais não foram detectados.

### O que ainda vale

- pdfjs-dist **lê** geometria Skia (279–389 constructPath por página)
- Texto posicionado **está lá** (147–907 runs) — candidato a abordagem text-cluster
- Filtro de órfãos funciona (remove comentários) mas não ajuda se nós reais nunca entram

### Próximo spike recomendado

1. **003b-bezier-bbox + CTM** — rastrear `transform`/`save`/`restore`, bbox de paths bezier fechados como candidatos a nó
2. **003c-text-cluster** — agrupar `getTextContent()` por proximidade, linhas como arestas (fallback se geometria falhar)
3. Manter **fallback visão** híbrido até fidelidade ≥ edge F1 0.8 nos PDFs ORG
