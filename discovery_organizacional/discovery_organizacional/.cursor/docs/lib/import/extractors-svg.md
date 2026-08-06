# Import — Extractors SVG

**Última revisão:** 2026-06-22  
**Fontes:** `src/lib/import/extractors/svg-*`

Pipeline híbrido: parsing geométrico + vision fallback quando confiança baixa.

| Módulo | Responsabilidade |
|--------|------------------|
| `svg-hybrid.ts` | `extractSvgGraph` — orquestrador |
| `svg-parser.ts` | Parse DOM SVG |
| `svg-shapes.ts` | Detecta retângulos, losangos, ovais |
| `svg-connectors.ts` | Arestas/markers |
| `svg-sanitize.ts` | Remove elementos perigosos |
| `svg-confidence.ts` | Score para escolher hybrid vs vision |
| `svg-raster.ts` | Fallback raster + vision |
| `svg-normalizer.ts` | Coordenadas/bbox |

Fixtures: `src/lib/import/__fixtures__/svg/*.svg`

Adapter dense cards: `adapters/parse-dense-card.ts` — foreignObject Miro-like.
