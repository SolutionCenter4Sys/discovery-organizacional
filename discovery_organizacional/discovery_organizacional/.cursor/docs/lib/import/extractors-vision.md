# Import — Extractors Visão (PDF / Raster)

**Última revisão:** 2026-06-25  
**Fontes:** `src/lib/import/extractors/*`

---

## PDF

| Módulo | Função |
|--------|--------|
| `pdf-raster.ts` | Rasteriza páginas PDF para imagens |
| `pdf-vision.ts` | `extractGraphFromPdf` — visão por página |
| `pdf-fusion.ts` | Orquestrador síntese cruzada (strips + visão + spans) |
| `pdf-fusion-merge.ts` | `fuseLabelsByText`, `mergeStripGraphs`, `dropSpuriousNodes` |
| `pdf-fusion-segregate.ts` | `segregateContextualTexts` — spans PyMuPDF → `annotations[]`, demote nós-contexto |
| `prepare-image.ts` | Normaliza buffer para OpenAI vision |

### Pipeline `pdf-fusion` (PDFs Miro densos)

Ordem invariante em `extractGraphFromPdfFusion`:

1. `renderPdfStrips` — recortes HD via PyMuPDF
2. `callVisionGraphAgentOnce` por strip — topologia + shapes
3. `mergeStripGraphs` — une strips (dedup exige **label igual + proximidade** — IMP-05)
4. `fuseLabelsByText` — corrige grafia visão × spans nativos (Dice — IMP-02)
5. `segregateContextualTexts` — citações/bullets → `ImportGraph.annotations[]` (LAY-01)
6. `dropSpuriousNodes` — limpeza (exceção **rhombus label vazio** — IMP-03)

Saída: `ImportGraph` com `method: "pdf-fusion"`, `warnings[]` em pt-BR e `annotations?: ImportAnnotation[]` (Phase 16, `kind: "contextual"`).

Quando PyMuPDF indisponível: warning `"segregação contextual limitada"` — extração não falha.

## Raster (PNG/JPG/WEBP)

| Módulo | Função |
|--------|--------|
| `image-vision.ts` | `extractGraphFromImage` — fallback por tiles |
| `image-tiling.ts` | Divide imagens >2048px em tiles sobrepostos |
| `merge-tile-graphs.ts` | Une grafos parciais e deduplica nós na fronteira |

## Vision agent (compartilhado)

| Módulo | Função |
|--------|--------|
| `vision-agent.ts` | `callVisionGraphAgentOnce` — structured output, `max_tokens: 16384` |
| `vision-schema.ts` | JSON schema `ImportGraph` |
| `vision-prompts.ts` | Prompts por tipo de diagrama (+ prompt por tile) |
| `post-process.ts` | Pós-processamento LLM → grafo |

**Fluxo:** buffer → prepare → vision (once) → em `LengthFinishReasonError` → tiles → merge → `ImportGraph` raw → topology validate.

**Limites:**

- Arquivo: até 20 MB (`MAX_BUFFER_BYTES`)
- Saída LLM: até 16.384 tokens por passagem
- Tiling: tiles 2048×2048 com ~10% overlap quando a passagem única esgota tokens
- Erro `RESPONSE_TRUNCATED` (422) se diagrama ainda for denso demais após tiling

Modelo: gpt-4o vision (`detail: high` onde aplicável).

Tests: `*.test.ts` co-localizados; fixtures `vision-llm-response-mock.json`, `pdf-fusion-segregate-spans.json`.
