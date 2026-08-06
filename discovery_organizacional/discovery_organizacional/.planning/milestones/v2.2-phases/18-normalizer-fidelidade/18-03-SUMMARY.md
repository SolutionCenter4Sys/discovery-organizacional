---
phase: 18-normalizer-fidelidade
plan: 03
subsystem: import
tags: [placeholders, attach-annotations, graph-to-reactflow]

requires:
  - phase: 18-normalizer-fidelidade
    plan: 01
  - phase: 18-normalizer-fidelidade
    plan: 02
  - phase: 16-contrato-em-camadas
    provides: ImportAnnotation kind contextual
provides:
  - Placeholders para endpoints ausentes (NOR-02)
  - attachAnnotationsToNodes por overlap bbox (LAY-02)
  - GraphToReactFlowResult.annotations para Phase 19
affects: [19-golden-persistencia, import-engine]

tech-stack:
  added: []
  patterns: ["placeholder action com nodeSizeFallback", "overlapArea reutilizado de pdf-node-utils"]

key-files:
  created:
    - src/lib/import/normalize/attach-annotations.ts
    - src/lib/import/normalize/attach-annotations.test.ts
  modified:
    - src/lib/import/normalize/graph-to-reactflow.ts
    - src/lib/import/normalize/graph-to-reactflow.test.ts
    - src/lib/import/fidelity/compare-fixture.ts

key-decisions:
  - "Arestas nunca descartadas silenciosamente — placeholder + warning pt-BR"
  - "attachToNodeId explícito preservado; overlap zero → warning sem reatribuição forçada"

requirements-completed: [NOR-02, LAY-02]

duration: 14min
completed: 2026-06-25
---

# Phase 18 Plan 03: Placeholders + Annotation Attach Summary

**Arestas órfãs geram nós placeholder visíveis; anotações contextuais resolvem attachToNodeId por proximidade espacial.**

## Accomplishments

- `graphToReactFlow` cria placeholders `[ausente: id]` com `nodeSizeFallback("action")`
- Novo módulo `attach-annotations.ts` com overlap + desempate por centróide
- `GraphToReactFlowResult` expõe `annotations` resolvidas para downstream Phase 19

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] compareFixture commentCoverage sem persistedComments**
- **Found during:** verificação wave 3
- **Issue:** Golden com `annotationsRef` penalizava pass sem comentários persistidos
- **Fix:** `computeCommentCoverage` retorna eligible=0 quando `persistedComments` ausente

## Self-Check: PASSED
