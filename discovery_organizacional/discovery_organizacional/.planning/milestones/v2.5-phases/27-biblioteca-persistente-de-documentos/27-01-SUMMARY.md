---
phase: 27-biblioteca-persistente-de-documentos
plan: 01
subsystem: api
tags: [documents, s3, presigned-url, postgresql]
requires: [phase-26-store-document]
provides: [documents-queries, GET /documents, GET /documents/file]
affects: [supabase-queries, document-library]
tech-stack:
  added: []
  patterns: [documents-queries module, presigned JSON response]
key-files:
  created: [src/lib/db/documents-queries.ts, src/app/api/processes/[id]/documents/route.ts, src/app/api/processes/[id]/documents/[doc_id]/file/route.ts]
  modified: [src/types/index.ts, src/lib/storage/s3-env.ts]
decisions:
  - "Presigned download retorna JSON { url, expiresAt } — client abre window.open"
  - "S3_PRESIGN_EXPIRES_SECONDS default 900s, mínimo 60"
metrics:
  duration: "~15min"
  completed: "2026-06-30"
---

# Phase 27 Plan 01: Documents API Summary

Biblioteca de documentos exposta via `listProcessDocumentsLibrary` e rotas GET autenticadas com download presigned configurável.

## Self-Check: PASSED
