---
spike: 002
name: path-geometry-classifier
type: standard
validates: "Given closed paths from PDF operators, when classifyPathGeometry runs, then rectangle/rhombus/ellipse/line are distinguished"
verdict: VALIDATED
related: [003]
tags: [geometry, classifier]
---

# Spike 002: Path Geometry Classifier

## What This Validates

Given vértices de path fechado (retângulo axis-aligned, losango 4 vértices, elipse bezier, segmento de linha), when `classifyPathGeometry()` executa, then retorna geometria correta com confidence score.

## How to Run

```bash
npx vitest run .planning/spikes/002-path-geometry-classifier
```

## What to Expect

6 testes passando: retângulo, losango, elipse, linha, operador PDF `re`, path irregular → unknown.

## Investigation Trail

1. Reutilizou heurística de `isRhombusPolygon` do `svg-shapes.ts`
2. Adicionou `isAxisAlignedRectangle` e `isEllipseLike` (pontos em contorno elíptico)
3. Losangos e retângulos com 4 vértices distinguíveis por alinhamento aos eixos

## Results

**VALIDATED** para formas canônicas. **Risco remanescente:** losangos Skia exportados como bezier paths (não 4 vértices explícitos) ainda cairão em `unknown` — precisa amostragem de PDF real Miro para calibrar.

## Impact

Desbloqueia spike 003 e futura generalização de `classifySvgElement` para `<path>` genérico.
