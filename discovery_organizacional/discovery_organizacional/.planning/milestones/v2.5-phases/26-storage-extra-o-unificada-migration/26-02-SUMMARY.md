---
phase: 26-storage-extra-o-unificada-migration
plan: 02
subsystem: storage
tags: [s3, minio, upload, presigned-url]

requires:
  - phase: 26-01
    provides: S3 env config and migration 019 columns
provides:
  - S3 client singleton with upload/download/presigned URL
  - storeDocumentWithBinary domain orchestration
  - insertDocument extended for file_key metadata
affects: [26-04, 27-biblioteca]

tech-stack:
  added: []
  patterns: [globalThis._s3Client singleton, buildFileKey with UUID prefix]

key-files:
  created:
    - src/lib/storage/s3-client.ts
    - src/lib/storage/s3-client.test.ts
    - src/lib/documents/store-document.ts
    - src/lib/documents/store-document.test.ts
  modified:
    - src/lib/db/flowchart-queries.ts

key-decisions:
  - "ensureBucket lazy no primeiro upload — sem init container mc"
  - "forcePathStyle: true para compatibilidade MinIO"

patterns-established:
  - "storeDocumentWithBinary: uploadObject → insertDocument com metadados"

requirements-completed: [STOR-01, STOR-03]

duration: 20min
completed: 2026-06-30
---

# Phase 26 Plan 02: S3 Client + storeDocument Summary

**Client S3 singleton MinIO-compatible com upload PDF mockado produzindo file_key no PostgreSQL**

## Performance

- **Duration:** 20 min
- **Tasks:** 3
- **Files modified:** 6

## Accomplishments

- s3-client.ts com buildFileKey, uploadObject, downloadObject, getPresignedDownloadUrl
- insertDocument persiste file_key, file_size, mime_type
- storeDocumentWithBinary orquestra S3 + DB
- Teste PDF mock prova ROADMAP #1 em nível de domínio

## Task Commits

1. **Task 1: S3 client** - `41308ad2f` (test)
2. **Task 2: insertDocument + storeDocumentWithBinary** - `fd56c467c` (feat)
3. **Task 3: PDF mock integration** - incluído em fd56c467c

## Deviations from Plan

None - plan executed exactly as written.

## Self-Check: PASSED

- src/lib/storage/s3-client.ts: FOUND
- src/lib/documents/store-document.ts: FOUND
- Commits 41308ad2f, fd56c467c: FOUND

---
*Phase: 26-storage-extra-o-unificada-migration*
*Completed: 2026-06-30*
