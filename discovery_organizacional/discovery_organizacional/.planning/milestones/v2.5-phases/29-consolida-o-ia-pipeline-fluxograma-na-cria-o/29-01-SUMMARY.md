---
phase: 29-consolida-o-ia-pipeline-fluxograma-na-cria-o
plan: 01
subsystem: flowchart-ai
tags: [documents, pipeline, consolidated-input, multi-doc]
requires: [phase-27-document-library, phase-28-from-documents]
provides: [generate-from-docs-api, fontes-cta, documents-origin-badge]
affects: [processes-page, approved-view, coherence-validator]
tech-stack:
  added: []
  patterns: [shared-pipeline-helper, two-step-preview-generate]
key-files:
  created:
    - src/lib/flowchart/generate-from-docs-pipeline.ts
    - src/app/api/processes/[id]/flowchart/generate-from-docs/route.ts
    - src/components/processes/generate-flowchart-from-docs.tsx
    - src/components/processes/flowchart/documents-origin-badge.tsx
  modified:
    - src/lib/agents/coherence-validator.ts
    - src/types/index.ts
    - src/lib/supabase-queries.ts
    - src/app/processes/[id]/page.tsx
    - src/components/processes/flowchart/approved-view.tsx
    - src/components/processes/flowchart/consolidated-input-editor.tsx
decisions:
  - Pipeline extraído para generate-from-docs-pipeline.ts reutilizando Agents 1–5 existentes
  - API em dois passos (preview → generate) para cumprir DOC-18
  - Conflitos multi-doc bloqueiam geração até revisão do ConsolidatedInput
  - source_ref documenta origem documental para badge DOC-20
metrics:
  duration: "~45min"
  completed: "2026-06-30"
---

# Phase 29 Plan 01: Consolidação IA + Pipeline Fluxograma Summary

**Pipeline documental reutilizando Agents 1–5 com preview de ConsolidatedInput, detecção de conflitos multi-doc e badge de rastreabilidade.**

## Accomplishments

- `POST /api/processes/[id]/flowchart/generate-from-docs` com steps `preview` e `generate`
- Botão "Gerar fluxograma" na aba Fontes com drawer de preview
- `runCoherenceValidator` estendido com `documentConflicts`
- Badge "Baseado em N documentos" no header do fluxograma
- 11 testes Vitest passando (pipeline, route, badge)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing functionality] ConsolidatedInputEditor em preview**
- **Found during:** Task 3
- **Issue:** Editor chamava PATCH API em estado preview inexistente
- **Fix:** Prop `localOnly` para edição em memória antes de gerar

None otherwise — plan executed as written.

## Self-Check: PASSED

- FOUND: src/lib/flowchart/generate-from-docs-pipeline.ts
- FOUND: src/app/api/processes/[id]/flowchart/generate-from-docs/route.ts
- FOUND: src/components/processes/generate-flowchart-from-docs.tsx
- Tests: 11/11 passed (vitest run 2026-06-30)
