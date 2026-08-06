---
phase: 18-normalizer-fidelidade
plan: 01
subsystem: import
tags: [normalizer, pdf-fusion, node-size-fallback, vitest]

requires:
  - phase: 17-extractor-contextual
    provides: ImportGraph com losangos vazios preservados na extração
provides:
  - dropSpuriousNodes edge-aware (rhombus + incident)
  - resolveImportNodeSize delegando a nodeSizeFallback SSOT
affects: [18-02, 18-03, graph-to-reactflow]

tech-stack:
  added: []
  patterns: ["NOR-01 dimensão canônica via node-size-fallback", "NOR-05 limpeza upstream shape/edge-aware"]

key-files:
  created: []
  modified:
    - src/lib/import/extractors/pdf-fusion-merge.ts
    - src/lib/import/extractors/pdf-fusion.test.ts
    - src/lib/import/normalize/apply-import-layout.ts
    - src/lib/import/normalize/apply-import-layout.test.ts

key-decisions:
  - "Nós conectados (incident) têm precedência sobre stoplist — ícone Material conectado permanece"
  - "bbox não influencia width/height — apenas posição no layout"

requirements-completed: [NOR-05, NOR-01]

duration: 15min
completed: 2026-06-25
---

# Phase 18 Plan 01: Upstream Cleanup + Uniform Size Summary

**dropSpuriousNodes preserva losangos vazios e nós conectados; resolveImportNodeSize usa nodeSizeFallback (action 180×64).**

## Accomplishments

- Reescrito `dropSpuriousNodes` com regras shape/edge/stoplist em ordem determinística
- Removido `FALLBACK_SIZE_BY_TYPE` local; SSOT em `@/lib/flowchart/node-size-fallback`
- 5 casos Vitest em `pdf-fusion.test.ts` + 3 em `resolveImportNodeSize`

## Deviations from Plan

None — plan executed as written.

## Self-Check: PASSED
