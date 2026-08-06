---
phase: 27-biblioteca-persistente-de-documentos
plan: 04
subsystem: ui
tags: [response-origin, doc-09]
requires: [27-03]
provides: [ResponseOriginBadge]
affects: [process-responses]
tech-stack:
  added: []
  patterns: [title tooltip nativo, document-origin.ts]
key-files:
  created: [src/components/processes/response-origin-badge.tsx, process-responses.test.tsx]
  modified: [src/components/processes/process-responses.tsx]
decisions:
  - "Tooltip via title HTML (sem shadcn Tooltip)"
metrics:
  duration: "~5min"
  completed: "2026-06-30"
---

# Phase 27 Plan 04: Response Origin Badge Summary

Respostas com `[Via documento:` exibem ícone FileText com tooltip ao lado da pergunta em ProcessResponses.

## Self-Check: PASSED
