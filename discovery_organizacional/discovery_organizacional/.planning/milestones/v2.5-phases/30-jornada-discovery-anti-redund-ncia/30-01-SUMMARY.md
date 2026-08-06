---
phase: 30-jornada-discovery-anti-redund-ncia
plan: 01
subsystem: discovery-journey
tags: [reanalyze, anti-redundancy, fontes, quick-scan, creation-modes]
requires: [phase-27, phase-28]
provides: [reanalyze-endpoint, duplicate-upload-guard, interview-completeness-ui]
affects: [processes/new, processes/[id], document-library, document-uploader]
tech-stack:
  added: []
  patterns: [extracted_text reanalysis without re-upload, file_name+file_size dedup]
key-files:
  created:
    - src/app/api/processes/[id]/documents/[doc_id]/reanalyze/route.ts
    - src/lib/documents/duplicate-upload.ts
    - src/components/processes/interview-completeness-card.tsx
  modified:
    - src/lib/completeness.ts
    - src/lib/db/documents-queries.ts
    - src/components/processes/document-library.tsx
    - src/components/processes/document-uploader.tsx
    - src/app/processes/[id]/page.tsx
    - src/app/processes/new/page.tsx
decisions:
  - "Re-análise usa extracted_text persistido — sem re-upload (DOC-21)"
  - "Duplicata exata = file_name + file_size; mesmo nome tamanho diferente faz upsert (DOC-22)"
  - "Q1-Q10 medidos via QUESTIONS 1-10; CTA Quick Scan na aba Fontes (DOC-24)"
metrics:
  duration: "~45min"
  completed: "2026-06-30"
---

# Phase 30 Plan 01: Jornada Discovery + Anti-redundância Summary

**One-liner:** Re-análise por documento, bloqueio de upload duplicado, modos import/doc distintos e card Q1–Q10 na aba Fontes.

## What Was Built

### DOC-21 — Re-análise seletiva
- `POST /api/processes/[id]/documents/[doc_id]/reanalyze` lê `extracted_text` do banco e reexecuta `runDocumentAnalysis` + `persistAnalysisPrefill`.
- Botão **Re-analisar** (ícone RefreshCw) por linha na `DocumentLibrary` quando `has_extracted_text`.

### DOC-22 — Anti-redundância
- `findExactDuplicateDocument` + `isExactDocumentDuplicate` bloqueiam `file_name` + `file_size` idênticos.
- Server: `document-analysis` retorna **409** com "Documento já enviado".
- Client: `DocumentUploader` filtra duplicatas antes do upload e na fila de análise.

### DOC-23 — Modos distintos
- `/processes/new`: badges Topológico vs Semântico, cores info (import) vs accent (doc), headers e dropzones com temas separados.

### DOC-24 — Q1–Q10 pendentes
- `calculateInterviewCompleteness` + `InterviewCompletenessCard` na aba Fontes.
- CTA **Ir para Quick Scan** quando há perguntas pendentes.

## Commits

| Task | Hash | Message |
|------|------|---------|
| 1 | 28e653bb0 | feat(30-01): reanalyze API and duplicate upload guard |
| 2 | eacd4162a | feat(30-01): distinct import vs doc creation modes |
| 3 | 2821c3637 | feat(30-01): distinct import vs doc creation modes UI |

## Deviations from Plan

None — plan executed as written.

## Tests

17/17 tests phase 30 passed (completeness, duplicate-upload, documents-queries, document-analysis, reanalyze route).

## Self-Check: PASSED

- [x] reanalyze/route.ts exists
- [x] interview-completeness-card.tsx exists
- [x] Commits 28e653bb0, eacd4162a, 2821c3637 found
