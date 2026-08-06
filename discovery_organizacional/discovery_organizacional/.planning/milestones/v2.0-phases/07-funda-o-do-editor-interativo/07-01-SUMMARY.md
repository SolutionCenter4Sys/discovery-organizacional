---
phase: 07-funda-o-do-editor-interativo
plan: "01"
subsystem: api
tags: [reactflow, json-schema, migration, vitest, typescript]

requires:
  - phase: 06-layout-fiel-labels-ramo
    provides: graph-to-reactflow e entry points de import estáveis
provides:
  - Schema ReactFlowJson v2 com campos opcionais backward-compatible
  - migrateReactFlowJson idempotente com testes Vitest
  - Wiring de migração em leitura DB, canvas, draft local e rotas de import
affects:
  - 08-visual-alinhamento-profissional
  - 11-subflows-e-richtext

tech-stack:
  added: []
  patterns:
    - "Migração JSON pura em memória nos boundaries de leitura/escrita"
    - "CURRENT_REACTFLOW_JSON_VERSION = 2 como fonte única de versão canônica"

key-files:
  created:
    - src/lib/flowchart/migrate-reactflow-json.ts
    - src/lib/flowchart/migrate-reactflow-json.test.ts
  modified:
    - src/types/flowchart.ts
    - src/lib/db/flowchart-queries.ts
    - src/components/processes/flowchart/editor/canvas.tsx
    - src/hooks/use-flow-draft.ts
    - src/lib/import/normalize/graph-to-reactflow.ts

key-decisions:
  - "Campos v2 permanecem opcionais nos tipos; defaults ficam no migrador"
  - "Persistência v2 só em mutação/publicação — leitura normaliza em memória via toProcessFlowchart"
  - "graph-to-reactflow emite version 2 diretamente para novos imports"

patterns-established:
  - "migrateReactFlowJson(input: unknown) nunca lança — input inválido vira fluxo vazio v2"
  - "Idempotência: migrate(migrate(x)) === migrate(x)"

requirements-completed: [SCHM-01, SCHM-02]

duration: 12min
completed: 2026-06-23
---

# Phase 07 Plan 01: Schema v2 e migrateReactFlowJson Summary

**Schema ReactFlowJson v2 com migrador idempotente wired em DB, canvas, draft local e rotas de import — sem ALTER TABLE**

## Performance

- **Duration:** ~12 min
- **Started:** 2026-06-23T19:00:56Z
- **Completed:** 2026-06-23T19:12:00Z
- **Tasks:** 3
- **Files modified:** 15

## Accomplishments

- Tipos v2 exportados (`EdgePathMode`, `EdgeMarkerConfig`, campos opcionais em node/edge, `version: 1 | 2`)
- `migrateReactFlowJson` puro com 7 testes Vitest (v1→v2, null/empty, defaults, idempotência, pass-through v2)
- Entry points wired: `flowchart-queries`, `canvas`, `use-flow-draft`, `start-blank`, `graph-to-reactflow`, `upload-document/apply`, `import-miro`, `swimlane-layout`, `editor/index`

## Task Commits

Each task was committed atomically:

1. **Task 1: Tipos ReactFlowJson v2 (SCHM-01)** - `54f64ff` (feat)
2. **Task 2: migrateReactFlowJson + testes Vitest (SCHM-02)** - `57a22fa` (test) + `8b4ee0a` (feat)
3. **Task 3: Wiring migrateReactFlowJson nos entry points (SCHM-02)** - `2de344f` (feat)

## Files Created/Modified

- `src/types/flowchart.ts` — union `version: 1 | 2`, tipos auxiliares e campos v2 opcionais
- `src/lib/flowchart/migrate-reactflow-json.ts` — migrador defensivo O(n), exporta `CURRENT_REACTFLOW_JSON_VERSION`
- `src/lib/flowchart/migrate-reactflow-json.test.ts` — 6 behaviors + export constant
- `src/lib/db/flowchart-queries.ts` — `toProcessFlowchart` aplica migração em leitura
- `src/components/processes/flowchart/editor/canvas.tsx` — migração no load e `currentJson`
- `src/hooks/use-flow-draft.ts` — migra rascunho local antes de restaurar
- Rotas e normalizers — bootstrap/import emitem ou migram para v2

## Decisions Made

- Defaults de campos v2 no migrador, não nos tipos TypeScript (backward-compatible strict)
- Leitura DB normaliza em memória; escrita v2 ocorre naturalmente na primeira mutação/publicação
- Novos fluxos via `graph-to-reactflow` nascem já em v2

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Testes de import/Miro atualizados para version 2**
- **Found during:** Task 3 (verificação `npm test`)
- **Issue:** `graph-to-reactflow` passou a emitir v2; testes em `import-engine.test.ts` e `miro/normalizer.test.ts` ainda assertavam v1
- **Fix:** Expectativas atualizadas para `version: 2` (além dos arquivos listados no plano)
- **Files modified:** `src/lib/import/import-engine.test.ts`, `src/lib/miro/normalizer.test.ts`
- **Committed in:** `2de344f` (Task 3 commit)

---

**Total deviations:** 1 auto-fixed (1 blocking)
**Impact on plan:** Necessário para suite verde nos módulos afetados pela mudança de versão de saída.

## Issues Encountered

- `npm test` completo ainda falha em 5 testes **pré-existentes** fora do escopo deste plano:
  - `scripts/migrate.test.ts` (3 falhas)
  - `.planning/spikes/003-pdf-vector-extractor-proto/pdf-vector-extract.test.ts` (2 falhas)
- Todos os testes relacionados a SCHM-01/SCHM-02 passam (incl. `migrate-reactflow-json.test.ts`, `start-blank`, `graph-to-reactflow`, `use-flow-draft`)

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Fundação JSON v2 pronta para Phase 08 (visual) e Phase 11 (subflows/richtext)
- Consumidores podem assumir `migrateReactFlowJson` já aplicado nos boundaries de leitura
- Nenhuma migration SQL necessária

## Self-Check: PASSED

- FOUND: src/lib/flowchart/migrate-reactflow-json.ts
- FOUND: src/lib/flowchart/migrate-reactflow-json.test.ts
- FOUND: src/types/flowchart.ts (version 1 | 2)
- FOUND: commit 54f64ff
- FOUND: commit 57a22fa
- FOUND: commit 8b4ee0a
- FOUND: commit 2de344f

---
*Phase: 07-funda-o-do-editor-interativo*
*Completed: 2026-06-23*
