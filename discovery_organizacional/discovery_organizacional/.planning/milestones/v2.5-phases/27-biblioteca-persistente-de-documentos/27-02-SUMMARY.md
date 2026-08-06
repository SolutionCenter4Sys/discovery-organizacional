---
phase: 27-biblioteca-persistente-de-documentos
plan: 02
subsystem: api
tags: [upload, store-document-from-buffer]
requires: [27-01]
provides: [semantic-upload-persist, document-analysis-persist]
affects: [documents-queries consumers]
tech-stack:
  added: []
  patterns: [resolveSupportedMime helper]
key-files:
  created: [src/lib/documents/resolve-supported-mime.ts, src/app/api/document-analysis/route.test.ts]
  modified: [src/app/api/processes/[id]/flowchart/upload-document/route.ts, src/app/api/document-analysis/route.ts]
decisions:
  - "Imagens em document-analysis continuam insertDocument sem file_key"
metrics:
  duration: "~10min"
  completed: "2026-06-30"
---

# Phase 27 Plan 02: Upload Wiring Summary

Rotas de upload semântico e document-analysis passam a persistir binário+texto via `storeDocumentFromBuffer` para MIME suportados.

## Deviations from Plan

None - plan executed as written.

## Self-Check: PASSED
