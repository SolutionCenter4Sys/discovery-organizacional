---
spike: 004
name: fidelity-comparison
type: comparison
validates: "Given 4 PDFs Miro/Skia reais, when all extractors run, then identify highest-fidelity approach"
verdict: VALIDATED
related: [003]
tags: [comparison, fidelity, bezier, vision, text-cluster]
---

# Spike 004: Comparação de Fidelidade (4 PDFs ORG)

## Estratégias testadas

| ID | Nome | Descrição |
|----|------|-----------|
| A | rect19-only | Baseline spike 003 (só retângulos `[[19],[x,y,w,h]]`) |
| B | **bezier-ctm** | Paths fechados + matriz CTM (save/transform/restore) |
| C | text-cluster | Agrupa textos por proximidade |
| D | geo-text | Bezier + texto órfão |
| E | vision | Raster + gpt-4o (produção atual) |

## Resultados (2026-06-22)

### Tabela consolidada

| PDF | Textos fluxo | Shapes | Linhas | A rect19 | **B bezier** | D geo | E vision |
|-----|-------------|--------|--------|----------|--------------|-------|----------|
| 003 Negócios 1 | 121 | 27 | 21 | 2n/2e | **13n/12e** | 8n/7e | 12n/11e |
| 003 Negócios (1) | 188 | 48 | 34 | 2n/1e | **18n/25e** | 10n/12e | 13n/14e |
| 004 Solution Center | 824 | 99 | 66 | 2n/3e | **16n/25e** | 15n/14e | **FALHOU** |
| 009 Delivery | 156 | 57 | 29 | 2n/2e | 10n/10e | 6n/5e | **26n/25e** |

Tempos: vector ~100–430ms | vision ~10–30s (Solution Center ~145s antes de falhar)

### Ranking por score heurístico

| PDF | #1 | #2 | #3 |
|-----|----|----|-----|
| Negócios 1 | bezier-ctm (0.54) | geo-text (0.44) | vision ≈ bezier |
| Negócios (1) | bezier-ctm (0.53) | geo-text (0.42) | vision (13n) |
| Solution Center | bezier-ctm (0.40) | geo-text (0.34) | vision FAIL |
| Delivery | bezier-ctm (0.43) | vision **(26n)** | geo-text (0.35) |

### Amostra de labels — bezier-ctm vs vision (003 Negócios (1))

**bezier-ctm (18 nós):** Objetivo Área de Negócio, Account Review, Viabilidade e Solução… (+ citações longas como ruído)

**vision (13 nós):** Account Plan, Plano de Ação, Aprovação Plano de Ação, Account Review, Consulting…

Ambos capturam o fluxo real; bezier tende a incluir **caixas de citação** como nós; vision é mais seletivo mas perde alguns nós.

## Veredictos por estratégia

| Estratégia | Verdict | Motivo |
|------------|---------|--------|
| rect19-only | **INVALIDATED** | Sempre 2 nós (cabeçalho/rodapé) |
| text-cluster | **INVALIDATED** | 1 nó após filtro — clusters não conectam por linhas |
| bezier-ctm | **VALIDATED** | Melhor vector puro; ~40–55% do score máximo; rápido |
| geo-text | **PARTIAL** | Melhor labels em alguns casos, menos nós |
| vision | **PARTIAL** | Melhor em Delivery; falha em diagramas densos; lento + API |

## Recomendação para build

```
pdf-hybrid.ts (substituir pdf-vision.ts como entry):
  1. extractBezierCtm(buffer)     — ~200ms, sem API
  2. computeParserConfidence()    — nós vs textos, edge/line ratio, label coverage
  3. se confiança < 0.8 OU nós < sqrt(flowTexts):
       fallback extractGraphFromPdf (vision + tiling)
```

**Prioridade de implementação:**
1. Portar `bezier-ctm` para `src/lib/import/extractors/pdf-vector.ts`
2. Filtro de ruído: descartar shapes com label > 120 chars (citações) ou área < threshold
3. Não usar text-cluster como primário
4. Manter vision como fallback — único que salvou Delivery (26 nós) e único caminho para Solution Center

## Como reproduzir

```bash
npx tsx .planning/spikes/004-fidelity-comparison/compare-all.mjs
npx tsx .planning/spikes/004-fidelity-comparison/run-vision-isolated.mjs "C:\caminho\fluxo.pdf" out.json
```

Relatórios: `.planning/spikes/004-fidelity-comparison/reports/`
